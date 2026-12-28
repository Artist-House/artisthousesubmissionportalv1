"use client";

import { useState } from "react";
import { uploadFile } from "@/lib/upload-file";

const KINDS = [
  { key: "cover_art", label: "Cover Art", accept: "image/*" },
  { key: "lyrics", label: "Lyrics", accept: undefined },
  { key: "thumbnail", label: "Thumbnail", accept: "image/*" }
];

// A release's cover art, lyrics and thumbnail. A new file takes the old one's
// place and saves at once.
export default function ReleaseFiles({ row, isSaving, onSave }) {
  const [progress, setProgress] = useState({});
  const [error, setError] = useState("");

  // Some older files are stored nowhere but on the release's Notion page.
  function mayReplace(kind, label) {
    const files = row.notion_files?.[kind] || [];

    return !files.length || window.confirm(`Replace ${files.map((file) => file.name || label).join(", ")}?`);
  }

  async function upload(kind, file) {
    setError("");
    setProgress((previous) => ({ ...previous, [kind]: 0 }));

    try {
      const stored = await uploadFile({
        submissionId: row.id,
        kind,
        file,
        onProgress: (percent) => setProgress((previous) => ({ ...previous, [kind]: percent }))
      });

      await onSave({ kind, upload: stored });
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      setProgress(({ [kind]: done, ...others }) => others);
    }
  }

  function addLink(kind, label) {
    const url = window.prompt(`Link to the ${label.toLowerCase()}`)?.trim();

    if (url && mayReplace(kind, label)) {
      onSave({ kind, url });
    }
  }

  return (
    <div className="admin-files">
      {error ? <div className="admin-banner admin-banner--error">{error}</div> : null}
      {KINDS.map(({ key, label, accept }) => {
        const files = row.notion_files?.[key] || [];

        return (
          <div key={key} className="admin-files__kind">
            <span className="admin-files__label">{label}</span>
            <span className="admin-files__list">
              {files.length
                ? files.map((file, index) => (
                    // A file that is still only in Notion opens its page there.
                    <a key={index} href={file.url || row.legacy_notion_url} target="_blank" rel="noreferrer">
                      {file.name || label}
                      {file.url ? "" : " (in Notion)"}
                    </a>
                  ))
                : "—"}
            </span>
            {key in progress ? (
              <span className="admin-files__progress">Uploading {progress[key]}%</span>
            ) : (
              <span className="admin-files__actions">
                <label className="admin-ghost-button">
                  {files.length ? "Replace" : "Upload"}
                  <input
                    type="file"
                    accept={accept}
                    disabled={isSaving}
                    onChange={(event) => {
                      const file = event.target.files?.[0];

                      event.target.value = "";

                      if (file && mayReplace(key, label)) {
                        upload(key, file);
                      }
                    }}
                  />
                </label>
                <button type="button" className="admin-ghost-button" disabled={isSaving} onClick={() => addLink(key, label)}>
                  Link
                </button>
                {files.length ? (
                  <button
                    type="button"
                    className="admin-ghost-button admin-ghost-button--danger"
                    disabled={isSaving}
                    onClick={() => {
                      if (window.confirm(`Take the ${label.toLowerCase()} off this release?`)) {
                        onSave({ kind: key });
                      }
                    }}
                  >
                    Remove
                  </button>
                ) : null}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
