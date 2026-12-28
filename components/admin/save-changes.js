// Drop reads Notion's edits into the schedule every few minutes.
export const SCHEDULE_CATCHING_UP =
  "Saved to Notion. The release schedule will show it within a few minutes.";

async function send(path, method, payload) {
  const response = await fetch(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const body = await response.json();

  if (!response.ok) {
    throw new Error(body?.error || "Could not save the change.");
  }

  return body;
}

// Sends only what changed on a release, as { column: value }. Everything else on
// it stays as it is. Answers with `row`, the release as it is now, unless the
// schedule is still catching up (`syncWarning`).
export async function saveChanges(releaseId, columns) {
  return send(`/api/admin/releases/${encodeURIComponent(releaseId)}`, "PATCH", { columns });
}

// Puts a file in place of the release's cover art, lyrics or thumbnail: an
// `upload`, a `url`, or neither to take it off.
export async function saveFile(releaseId, file) {
  return send(`/api/admin/releases/${encodeURIComponent(releaseId)}/files`, "PUT", file);
}
