import { adminCreateSubmission, adminUpdateSubmission } from "@/lib/notion";
import { saveToSchedule } from "@/lib/release-schedule";

// Admin-portal write path: Notion first (source of truth), then the release
// schedule. The public portal's own route (app/api/submit-release) follows the
// same pattern with its richer asset handling.
export async function saveRelease({
  kind = "audio",
  payload,
  session,
  notionPageId = null,
  workflow = null
}) {
  const page = notionPageId
    ? await adminUpdateSubmission(kind, notionPageId, payload, session, workflow)
    : await adminCreateSubmission(kind, payload, session, workflow);

  const saved = await saveToSchedule(page);

  return {
    ok: true,
    pageId: page.id,
    syncWarning: !saved
  };
}
