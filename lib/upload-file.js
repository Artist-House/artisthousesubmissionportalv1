// Supabase project cap. Raising the project's Storage limit raises this too.
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

export function formatBytes(bytes) {
  if (!bytes) {
    return "";
  }

  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);

  return `${(bytes / 1024 ** index).toFixed(index ? 1 : 0)} ${units[index]}`;
}

// Uploads straight from the browser to Supabase Storage. Routing files through
// the API instead would cap them at Vercel's 4.5 MB request-body limit.
function uploadToSignedUrl(signedUrl, file, onProgress) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();

    request.open("PUT", signedUrl, true);
    request.setRequestHeader("Content-Type", file.type || "application/octet-stream");

    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    request.onload = () =>
      request.status >= 200 && request.status < 300
        ? resolve()
        : reject(new Error(`Upload failed (${request.status})`));
    request.onerror = () => reject(new Error("Upload failed. Check your connection and try again."));
    request.send(file);
  });
}

// Stores one file for a submission or a release, and answers with what the API
// needs to record it.
export async function uploadFile({ submissionId, kind, file, onProgress }) {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`${formatBytes(file.size)} exceeds the ${formatBytes(MAX_UPLOAD_BYTES)} upload limit.`);
  }

  const response = await fetch("/api/assets/upload-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ submissionId, kind, fileName: file.name })
  });
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || "Could not start upload.");
  }

  await uploadToSignedUrl(result.signedUrl, file, onProgress);

  return { kind, storagePath: result.path, fileName: file.name, mimeType: file.type, sizeBytes: file.size };
}
