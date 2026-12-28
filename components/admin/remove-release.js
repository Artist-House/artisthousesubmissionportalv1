"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatDate } from "@/components/admin/cell-value";
import { KIND_LABELS } from "@/lib/admin-form-config";

function useRemoved(row, afterwards) {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  async function change(removed) {
    setIsSaving(true);
    setError("");

    try {
      const response = await fetch(`/api/admin/releases/${encodeURIComponent(row.id)}/removed`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ removed })
      });
      const body = await response.json();

      if (!response.ok) {
        throw new Error(body?.error || "Could not change the release.");
      }

      afterwards();
    } catch (changeError) {
      setError(changeError.message);
      setIsSaving(false);
    }
  }

  return { change, isSaving, error };
}

function versionOf(row) {
  return row.product_versions?.length ? ` (${row.product_versions.join(", ")})` : "";
}

export function RemoveRelease({ row }) {
  const router = useRouter();
  const { change, isSaving, error } = useRemoved(row, () => router.push("/admin/releases?view=upcoming"));

  function handleClick() {
    const name = `“${row.title || "Untitled release"}”${versionOf(row)}`;

    if (
      window.confirm(
        `Remove ${name} from the release schedule?\n\nIt also leaves Drop. Its other versions stay. You can restore it from the Removed view.`
      )
    ) {
      change(true);
    }
  }

  return (
    <div className="admin-detail admin-record-extras">
      <section className="admin-detail__section">
        <div className="admin-detail__section-title">Remove</div>
        {error ? <div className="admin-banner admin-banner--error">{error}</div> : null}
        <button
          type="button"
          className="admin-ghost-button admin-ghost-button--danger"
          disabled={isSaving}
          onClick={handleClick}
        >
          {isSaving ? "Removing…" : "Remove release"}
        </button>
      </section>
    </div>
  );
}

// What a removed release's own page shows instead of its form.
export function RemovedRelease({ row }) {
  const router = useRouter();
  const { change, isSaving, error } = useRemoved(row, () => router.refresh());
  const facts = [
    ["Artist", row.display_artist],
    ["Product Version", row.product_versions?.join(", ")],
    ["Release Date", row.release_date && formatDate(row.release_date)],
    ["Status", row.status],
    ["UPC", row.upc]
  ].filter(([, value]) => value);

  return (
    <div className="admin-detail">
      <div className="admin-detail__header">
        <h1 className="admin-detail__title">{row.title || "Untitled release"}</h1>
        <span className="admin-detail__kind">{KIND_LABELS[row.kind] || row.kind}</span>
      </div>

      <div className="admin-banner admin-banner--warning">
        Removed on {formatDate(row.archived_at)} by {row.updated_by}. Restore it to see or edit
        everything on it.
      </div>

      <dl className="admin-removed__facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      {error ? <div className="admin-banner admin-banner--error">{error}</div> : null}

      <div className="admin-actions">
        <button type="button" disabled={isSaving} onClick={() => change(false)}>
          {isSaving ? "Restoring…" : "Restore release"}
        </button>
        <Link href="/admin/releases?view=removed">Back to removed releases</Link>
      </div>
    </div>
  );
}
