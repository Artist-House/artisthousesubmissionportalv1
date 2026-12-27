import { columnOf } from "@/lib/admin-form-config";
import { adminCreateSubmission, updateNotionProperties } from "@/lib/notion";
import { createInSchedule, editsInBeacon, saveToSchedule, updateInSchedule } from "@/lib/release-schedule";
import { loadFields } from "@/lib/schema-fields";
import { submissionColumns } from "@/lib/submission-columns";
import { numberTracks } from "@/lib/validation";

// Admin-portal write path: straight to the release schedule or, until the switch,
// Notion first and then the schedule. The public form does the same through
// lib/submissions.js.
export async function createRelease({ kind, payload, session, workflow = null }) {
  if (await editsInBeacon()) {
    const release = { kind, ...submissionColumns(kind, payload, { email: session.email }) };

    if (workflow?.status) {
      release.status = workflow.status;
    }

    if (workflow?.productVersion) {
      release.product_versions = [workflow.productVersion];
    }

    return { ok: true, pageId: await createInSchedule(release, session.email), syncWarning: false };
  }

  const page = await adminCreateSubmission(kind, payload, session, workflow);

  return { ok: true, pageId: page.id, syncWarning: !(await saveToSchedule(page)) };
}

// The asset box that goes with a field: ticked when it's filled in, unticked
// when it's emptied. Boxes whose field wasn't touched are left alone, since the
// team also ticks them by hand for files that arrive another way.
const BOX_BY_KEY = {
  appleMotionArtLink: "has_motion_art",
  audioFileLink: "has_master_audio",
  coverArtUrl: "has_cover_art",
  dolbyAtmosLink: "has_dolby_atmos",
  keywords: "has_keywords",
  lyricsUrl: "has_lyrics",
  videoDescription: "has_video_description",
  videoLink: "has_video_file"
};

function columnValue(row, key, value) {
  switch (key) {
    case "releaseType":
      return value === "single" ? "Single" : "Album / EP";
    case "tracklist":
    case "waterfallTracklist":
      return numberTracks(value);
    case "productVersion":
      // The form shows the first one. A release can have more: those stay.
      return [...new Set([value, ...(row.product_versions || []).slice(1)])].filter(Boolean);
    default:
      return value;
  }
}

// Writes the fields in `changes` (form keys) and nothing else.
export async function updateRelease(row, changes, session) {
  const { coverArtUrl: coverArt, lyricsUrl: lyrics, ...rest } = changes;
  const columns = {};

  for (const [key, value] of Object.entries(rest)) {
    columns[columnOf(row.kind, key)] = columnValue(row, key, value);
  }

  for (const [key, box] of Object.entries(BOX_BY_KEY)) {
    if (key in changes) {
      columns[box] = Boolean(changes[key]);
    }
  }

  return updateColumns(row, columns, session, { coverArt, lyrics });
}

// Writes the given schedule columns, and a link in place of the cover art or
// the lyrics.
export async function updateColumns(row, columns, session, { coverArt, lyrics } = {}) {
  if (await editsInBeacon()) {
    const files = {
      ...(coverArt && { cover_art: [{ name: "Cover Art URL", url: coverArt }] }),
      ...(lyrics && { lyrics: [{ name: "Lyrics URL", url: lyrics }] })
    };

    await updateInSchedule(row.id, { ...columns, files }, session.email);

    return { ok: true, pageId: row.id, syncWarning: false };
  }

  return updateInNotion(row, columns, { coverArt, lyrics });
}

async function updateInNotion(row, columns, files) {
  if (!row.legacy_notion_page_id) {
    throw new Error("This release has no Notion page, so it can't be edited here yet.");
  }

  const fields = new Map((await loadFields()).map((field) => [field.column_name, field]));
  const values = Object.entries(columns).map(([column, value]) => {
    const field = fields.get(column);

    if (!field?.editable || !field.notion_property_id) {
      throw new Error(field ? `${field.label} can't be edited here.` : "This field can't be edited here.");
    }

    return { propertyId: field.notion_property_id, value };
  });
  const page = await updateNotionProperties(row.legacy_notion_page_id, values, files);

  return { ok: true, pageId: page.id, syncWarning: !(await saveToSchedule(page)) };
}
