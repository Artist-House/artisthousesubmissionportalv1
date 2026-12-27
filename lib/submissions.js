import "server-only";

import * as notion from "@/lib/notion";
import { lookbackDate, normalizeText, pickPlaceholderMatch, MAIN_PRODUCT_VERSION } from "@/lib/placeholder-match";
import { INTERNAL_EMAIL_DOMAIN } from "@/lib/release-config";
import {
  createInSchedule,
  editsInBeacon,
  getRelease,
  saveToSchedule,
  selectReleases,
  updateInSchedule
} from "@/lib/release-schedule";
import { getSharedDb } from "@/lib/shared-db";
import { submissionColumns, toPlaceholderCandidate, toSubmission } from "@/lib/submission-columns";

// What the public form and the placeholder screen need from wherever releases
// are edited: Notion for now, the release schedule itself after the switch.
// Both do the same things. `inNotion` goes when Notion does.

export async function getSubmissionStore() {
  return (await editsInBeacon()) ? inSchedule : inNotion;
}

function sameEmail(left, right) {
  const email = String(left || "").trim().toLowerCase();

  return Boolean(email) && email === String(right || "").trim().toLowerCase();
}

async function rowsOf(query) {
  const { data, error } = await query;

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

const inSchedule = {
  attachesFiles: false,

  // A submitter's own releases, last edited first.
  async listByEmail(email) {
    // "_" and "%" mean something to ilike, so the address is compared again.
    const rows = await rowsOf(
      selectReleases()
        .ilike("submitter_email", `%${email.trim()}%`)
        .order("updated_at", { ascending: false })
        .order("id")
    );

    return rows.filter((row) => sameEmail(row.submitter_email, email)).map((row) => toSubmission(row));
  },

  async get(id, kind) {
    const row = await getRelease(id);

    if (!row) {
      throw new Error("Submission not found.");
    }

    return toSubmission(row, kind === "audio" ? kind : undefined);
  },

  async findPlaceholder(submission, email) {
    const today = new Date().toISOString().slice(0, 10);
    const rows = await rowsOf(
      selectReleases().or(`release_date.gte.${lookbackDate(today)},release_date.is.null`)
    );

    return pickPlaceholderMatch(rows.map(toPlaceholderCandidate), submission, {
      sessionEmail: email,
      internalDomain: INTERNAL_EMAIL_DOMAIN,
      today
    });
  },

  // `id` is the submitter's own release; `placeholderId` one that
  // findPlaceholder chose, never the browser. Returns the release's id.
  async save({ kind, id, placeholderId, payload, uploads, session }) {
    const releaseId = id || placeholderId;
    const row = releaseId ? await getRelease(releaseId) : null;

    if (releaseId && !row) {
      throw new Error("Submission not found.");
    }

    if (id && !sameEmail(row.submitter_email, session.email)) {
      throw new Error("Unauthorized to edit this submission.");
    }

    const columns = submissionColumns(kind, payload, {
      row,
      filling: Boolean(placeholderId),
      uploads,
      email: session.email
    });

    if (!row) {
      return createInSchedule({ kind, ...columns }, session.email);
    }

    // A placeholder that's filled in counts as a new release: it gets its extra
    // versions, and the team is told.
    await updateInSchedule(
      row.id,
      placeholderId ? { ...columns, placeholder_filled: true } : columns,
      session.email
    );

    return row.id;
  },

  // Artist House's roster, as kept in Drop.
  async listArtists() {
    return rowsOf(getSharedDb().from("artists").select("id, name").order("name"));
  },

  // Mirrors what the team enters by hand: Main product, Scheduled, no
  // submitter. Scheduled is what makes Drop create the release's Drive folder.
  async createPlaceholder({ artist, title, releaseDate, dealTags, releaseType }, session) {
    const rosterArtist = (await this.listArtists()).find(
      (entry) => normalizeText(entry.name) === normalizeText(artist)
    );
    const id = await createInSchedule(
      {
        kind: "audio",
        artist_id: rosterArtist?.id || null,
        display_artist: rosterArtist?.name || artist,
        product_versions: [MAIN_PRODUCT_VERSION],
        release_date: releaseDate,
        release_type: releaseType ? (releaseType === "album" ? "Album / EP" : "Single") : null,
        status: "Scheduled",
        tags: dealTags,
        title
      },
      session.email
    );

    return { id, linkedArtist: Boolean(rosterArtist), saved: true };
  }
};

const NOTION_SAVES = {
  audio: { create: notion.createReleaseSubmission, update: notion.updateReleaseSubmission },
  publishing: { create: notion.createPublishingSubmission, update: notion.updatePublishingSubmission },
  video: { create: notion.createVideoSubmission, update: notion.updateVideoSubmission }
};

const inNotion = {
  // Small files are also put on the Notion page itself.
  attachesFiles: true,

  listByEmail: notion.findReleaseSubmissionsByEmail,
  listArtists: notion.listArtists,
  findPlaceholder: notion.findPlaceholderForSubmission,

  async get(id, kind) {
    return (await notion.getReleaseSubmissionById(id, { asRelease: kind === "audio" })).mapped;
  },

  async save({ kind, id, placeholderId, payload, files, session }) {
    const { create, update } = NOTION_SAVES[kind];
    const page = id
      ? await update(id, payload, files, session)
      : placeholderId
        ? await notion.enhanceReleasePlaceholder(placeholderId, payload, files, session)
        : await create(payload, files, session);

    await saveToSchedule(page);

    return page.id;
  },

  async createPlaceholder(payload) {
    const { page, linkedArtist } = await notion.createReleasePlaceholder(payload);

    return { id: page.id, linkedArtist, saved: await saveToSchedule(page) };
  }
};
