// Drop reads Notion's edits into the schedule every few minutes.
export const SCHEDULE_CATCHING_UP =
  "Saved to Notion. The release schedule will show it within a few minutes.";

// Sends only what changed on a release. Everything else on it stays as it is.
export async function saveChanges(releaseId, changes) {
  const response = await fetch(`/api/admin/releases/${encodeURIComponent(releaseId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ changes })
  });
  const body = await response.json();

  if (!response.ok) {
    throw new Error(body?.error || "Could not save the change.");
  }

  return body;
}
