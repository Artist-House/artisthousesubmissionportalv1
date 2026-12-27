import "server-only";

import { sendEmail } from "@/lib/email";
import { PORTAL_URL } from "@/lib/release-config";
import { getSharedDb } from "@/lib/shared-db";

// Tells the team about releases, in Slack or by email, as Notion's automations
// did. The database decides what is worth a message and who gets it
// (release_message_types there), and keeps each message until it's sent.

const HEADLINES = {
  label_added: "NEW: An audio release has been submitted!",
  label_filled: "SUBMITTED: The submission form for a scheduled audio release has been filled in!",
  management_added: "NEW: A management release has been submitted!",
  management_filled: "SUBMITTED: The submission form for a scheduled management release has been filled in!",
  video_added: "NEW: A video has been submitted!",
  publishing_added: "NEW: A publishing release has been submitted!",
  yes_yes_yes_added: "NEW: A Yes Yes Yes release has been submitted!",
  audio_scheduled: "SCHEDULED: An audio release has been scheduled!",
  audio_delivered: "DELIVERED: An audio release has been delivered to DSPs!",
  video_scheduled: "SCHEDULED: A video has been scheduled!",
  video_delivered: "DELIVERED: A video has been delivered to DSPs!",
  curve: "CURVE: A release has been added to Curve!",
  disco: "DISCO: A release has been added to DISCO!",
  automation_failed: "PLEASE CHECK: This release was saved, but its automatic steps didn't run."
};

const TENTATIVE =
  "This is now on the release schedule under “Tentative”. Please review and update it when new information becomes available.";

const NOTES = { audio_scheduled: TENTATIVE, video_scheduled: TENTATIVE };

function longDate(date) {
  return date
    ? new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" })
    : "";
}

function describe(message, release) {
  const facts = [
    ["Title", release.title],
    ["Artist", release.display_artist],
    ["Release Date", longDate(release.release_date)],
    ["Assets Due Date", release.kind === "publishing" ? "" : longDate(release.assets_due_date)]
  ];

  return {
    headline: HEADLINES[message.type] || message.type,
    facts: facts.filter(([, value]) => value).map(([label, value]) => `${label}: ${value}`),
    note: [NOTES[message.type], message.detail].filter(Boolean).join("\n"),
    url: `${PORTAL_URL}/admin/releases/${release.id}`,
    by: message.changed_by ? `By ${message.changed_by}` : ""
  };
}

function inSlackMarkup(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

async function postToSlack(channel, { headline, facts, note, url, by }) {
  if (!process.env.SLACK_BOT_TOKEN) {
    throw new Error("SLACK_BOT_TOKEN is not set.");
  }

  const text = [
    `*${inSlackMarkup(headline)}*`,
    ...facts.map(inSlackMarkup),
    inSlackMarkup(note),
    `<${url}|Open in Beacon>`,
    by && `_${inSlackMarkup(by)}_`
  ]
    .filter(Boolean)
    .join("\n");

  const response = await fetch("https://slack.com/api/chat.postMessage", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.SLACK_BOT_TOKEN}`,
      "Content-Type": "application/json; charset=utf-8"
    },
    body: JSON.stringify({ channel, text, unfurl_links: false }),
    signal: AbortSignal.timeout(10_000)
  });
  // Slack answers 200 with ok: false when it refuses a post.
  const result = await response.json().catch(() => ({}));

  if (!result.ok) {
    throw new Error(`Slack: ${result.error || response.status}`);
  }
}

async function emailTo(address, { headline, facts, note, url, by }, release) {
  await sendEmail({
    to: address,
    subject: `${headline.split(":")[0]}: ${release.title}`,
    text: [[headline], facts, [note], [`Open in Beacon: ${url}`, by]]
      .map((lines) => lines.filter(Boolean).join("\n"))
      .filter(Boolean)
      .join("\n\n")
  });
}

async function waitingMessages(db) {
  const { data, error } = await db.rpc("beacon_take_messages");

  if (error) {
    throw new Error(error.message);
  }

  return data.sort((left, right) => left.id - right.id);
}

async function releasesOf(db, messages) {
  const { data, error } = await db
    .from("releases_view")
    .select("id, kind, title, display_artist, release_date, assets_due_date")
    .in("id", [...new Set(messages.map((message) => message.release_id))]);

  if (error) {
    throw new Error(error.message);
  }

  return new Map(data.map((release) => [release.id, release]));
}

// Sends what is waiting. One that fails is tried again later: the database
// hands it out again, up to 8 times over about 10 hours.
export async function sendWaitingMessages() {
  const db = getSharedDb();
  const messages = await waitingMessages(db);
  const releases = messages.length ? await releasesOf(db, messages) : new Map();
  let failed = 0;

  // One after the other, so a channel gets them in order.
  for (const message of messages) {
    const release = releases.get(message.release_id);
    let problem = null;

    try {
      const content = describe(message, release);

      await (message.send_to.includes("@")
        ? emailTo(message.send_to, content, release)
        : postToSlack(message.send_to, content));
    } catch (error) {
      problem = error?.message || "Unknown error";
      failed += 1;
      console.error(`Release message ${message.id} (${message.type}) not sent:`, problem);
    }

    const { error } = await db.rpc("beacon_message_done", { message_id: message.id, error: problem });

    if (error) {
      console.error(`Release message ${message.id} not marked as sent:`, error.message);
    }
  }

  return { sent: messages.length - failed, failed };
}
