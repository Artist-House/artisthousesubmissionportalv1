import { adminCreateSubmission, updateNotionProperties } from "@/lib/notion";
import {
  createInSchedule,
  editsInBeacon,
  getRelease,
  saveToSchedule,
  updateInSchedule
} from "@/lib/release-schedule";
import { loadFields } from "@/lib/schema-fields";
import { submissionColumns } from "@/lib/submission-columns";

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
const BOX_BY_COLUMN = {
  audio_files_url: "has_master_audio",
  dolby_atmos_url: "has_dolby_atmos",
  keywords: "has_keywords",
  motion_art_url: "has_motion_art",
  video_description: "has_video_description",
  video_url: "has_video_file"
};

function withBoxes(columns, files) {
  const boxes = {};

  for (const [column, box] of Object.entries(BOX_BY_COLUMN)) {
    if (column in columns) {
      boxes[box] = Boolean(String(columns[column] || "").trim());
    }
  }

  for (const [kind, list] of Object.entries(files)) {
    boxes[`has_${kind}`] = list.length > 0;
  }

  return { ...boxes, ...columns };
}

// Writes the given schedule columns and nothing else. `files` puts a list of
// { name, url } in place of the cover art, the lyrics or the thumbnail. Answers
// with the release as it is now, which can differ from what was sent: values are
// cleaned, boxes follow their field, and a new name can link another artist.
export async function updateColumns(row, columns, session, files = {}) {
  const changes = withBoxes(columns, files);
  let syncWarning = false;

  if (await editsInBeacon()) {
    await updateInSchedule(row.id, { ...changes, files }, session.email);
  } else {
    syncWarning = !(await saveToSchedule(await updateInNotion(row, changes, files)));
  }

  return { ok: true, syncWarning, row: syncWarning ? null : await getRelease(row.id) };
}

async function updateInNotion(row, columns, files) {
  if (!row.legacy_notion_page_id) {
    throw new Error("This release has no Notion page, so it can't be edited here yet.");
  }

  // The schedule itself refuses these. Notion would accept them.
  if ("title" in columns && !String(columns.title || "").trim()) {
    throw new Error("Enter a release title.");
  }

  if ("status" in columns && !columns.status) {
    throw new Error("Choose a status.");
  }

  const fields = new Map((await loadFields()).map((field) => [field.column_name, field]));
  const values = Object.entries(columns).map(([column, value]) => {
    const field = fields.get(column);

    if (!field?.editable || !field.notion_property_id) {
      throw new Error(field ? `${field.label} can't be edited here.` : "This field can't be edited here.");
    }

    return { propertyId: field.notion_property_id, value };
  });

  return updateNotionProperties(row.legacy_notion_page_id, values, files);
}
