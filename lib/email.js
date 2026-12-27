import "server-only";

import { PORTAL_URL } from "@/lib/release-config";

const RESEND_API_URL = "https://api.resend.com/emails";
const DEFAULT_ACCESS_REQUEST_TO = "brandon@artisthouse.world,digitalops@artisthouse.world";
const DEFAULT_ACCESS_REQUEST_FROM = "Artist House Portal <onboarding@resend.dev>";

function getRecipients() {
  return (process.env.ACCESS_REQUEST_TO || DEFAULT_ACCESS_REQUEST_TO)
    .split(",")
    .map((address) => address.trim())
    .filter(Boolean);
}

export async function sendEmail({ to, subject, text }) {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not set.");
  }

  const response = await fetch(RESEND_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: process.env.ACCESS_REQUEST_FROM || DEFAULT_ACCESS_REQUEST_FROM,
      to: [to],
      subject,
      text
    }),
    signal: AbortSignal.timeout(10_000)
  });

  if (!response.ok) {
    throw new Error(`Resend: ${response.status} ${await response.text()}`);
  }
}

// Sends to each recipient separately: Resend rejects an entire request if any
// one recipient is not deliverable (e.g. sandbox mode only allows the account
// owner's address), and one bad recipient must not block the others.
async function sendToTeam({ subject, text }) {
  const results = await Promise.all(
    getRecipients().map(async (recipient) => {
      try {
        await sendEmail({ to: recipient, subject, text });
        console.log(`Email "${subject}" sent to ${recipient}`);
        return true;
      } catch (error) {
        console.error(`Failed to send "${subject}" to ${recipient}:`, error?.message);
        return false;
      }
    })
  );

  return results.some(Boolean);
}

export async function sendAccessRequestEmail({ email, name }) {
  const displayName = name ? `${name} (${email})` : email;

  return sendToTeam({
    subject: `Portal access request: ${email}`,
    text: `${displayName} needs access to the Artist House submission portal.\n\nTo grant access, add ${email} under Allowed Users in Beacon Admin:\n${PORTAL_URL}/admin/allowed-users`
  });
}

export async function sendSubmissionNotificationEmail({
  action,
  submitterEmail,
  submitterName,
  title,
  releaseType,
  kindLabel = "",
  changes = [],
  uploadedFiles = [],
  missingFields = []
}) {
  const displayName = submitterName ? `${submitterName} (${submitterEmail})` : submitterEmail;
  const releaseLabel = kindLabel || (releaseType === "single" ? "Single" : "Album / EP");
  const isEnhancement = action === "enhance";
  const showsBefore = action === "update" || isEnhancement;

  const lines = isEnhancement
    ? [
        `${displayName} submitted the full details for the scheduled ${releaseLabel} "${title}".`,
        "They were added to the existing placeholder in the Release Schedule (no duplicate was created)."
      ]
    : [
        `${displayName} ${action === "update" ? "updated" : "submitted"} the ${releaseLabel} "${title}" in the Artist House portal.`
      ];

  if (changes.length) {
    lines.push("");
    lines.push(
      action === "update"
        ? "What changed:"
        : isEnhancement
          ? "Added to the placeholder:"
          : "Submitted information:"
    );

    for (const change of changes) {
      if (showsBefore && change.before) {
        lines.push(`- ${change.label}: "${change.before}" -> "${change.after || "(cleared)"}"`);
      } else {
        lines.push(`- ${change.label}: ${change.after}`);
      }
    }
  }

  if (uploadedFiles.length) {
    lines.push("");
    lines.push(`Files attached: ${uploadedFiles.join(", ")}`);
  }

  if (missingFields.length) {
    lines.push("");
    lines.push(`Still missing: ${missingFields.join(", ")}`);
  }

  return sendToTeam({
    subject: `Portal ${
      action === "update" ? "update" : isEnhancement ? "submission (scheduled placeholder filled)" : "submission"
    }: ${title} (${submitterEmail})`,
    text: lines.join("\n")
  });
}
