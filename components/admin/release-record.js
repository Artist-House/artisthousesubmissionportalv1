"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatDate } from "@/components/admin/cell-value";
import FieldInput from "@/components/admin/field-input";
import ReleaseFiles from "@/components/admin/release-files";
import { RemoveRelease } from "@/components/admin/remove-release";
import { saveChanges, saveFile, SCHEDULE_CATCHING_UP } from "@/components/admin/save-changes";
import { KIND_LABELS } from "@/lib/admin-form-config";

// Groups this kind of release hardly ever uses start closed while they're empty.
const RARELY_USED = {
  audio: ["Video"],
  video: ["Links", "Publishing", "Registrations"],
  publishing: ["Genre", "Links", "Video"]
};

const isBlank = (value) => !value || (Array.isArray(value) && !value.length);
// Empty is empty, whether that's null, "" or [].
const isSame = (left, right) =>
  (isBlank(left) && isBlank(right)) || JSON.stringify(left) === JSON.stringify(right);

function groupsOf(fields) {
  const groups = new Map();

  for (const field of fields) {
    groups.set(field.group, [...(groups.get(field.group) || []), field]);
  }

  return [...groups];
}

function shownValue(field, value) {
  if (isBlank(value)) {
    return "—";
  }

  if (["date", "timestamp"].includes(field.type) || /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return formatDate(value);
  }

  return field.options?.find((option) => option.value === value)?.label || String(value);
}

// Every field of a release, as the schedule lists them. Boxes and files save at
// once, as they do in the lists. The rest waits for Save.
export default function ReleaseRecord({ row: initialRow, fields, canRemove }) {
  const [row, setRow] = useState(initialRow);
  const [edits, setEdits] = useState({});
  const [saving, setSaving] = useState(null);
  const [message, setMessage] = useState(null);

  const byKey = new Map(fields.map((field) => [field.key, field]));
  // A registration's date ("curve_date") is shown under its box ("curve").
  const isUnderBox = ({ key }) => key.endsWith("_date") && byKey.get(key.slice(0, -5))?.input === "checkbox";
  const dirty = Object.keys(edits).length;

  useEffect(() => {
    if (!dirty) {
      return undefined;
    }

    const warn = (event) => event.preventDefault();

    // Links inside Beacon don't reload the page, so the browser wouldn't ask.
    const ask = (event) => {
      const link = event.target.closest?.("a[href]");

      if (link && link.target !== "_blank" && !window.confirm("Leave without saving your changes?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", ask, true);

    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", ask, true);
    };
  }, [dirty]);

  function edit(key, value) {
    setMessage(null);
    setEdits(({ [key]: previous, ...others }) => (isSame(value, row[key]) ? others : { ...others, [key]: value }));
  }

  async function save(what, sent, request) {
    setSaving(what);
    setMessage(null);

    try {
      const { row: fresh, syncWarning } = await request;

      setRow((previous) => fresh || { ...previous, ...sent });
      // What was typed while this was saving stays an edit.
      setEdits((current) =>
        Object.fromEntries(Object.entries(current).filter(([key, value]) => !(key in sent) || !isSame(value, sent[key])))
      );
      setMessage(syncWarning ? { tone: "warning", text: SCHEDULE_CATCHING_UP } : { tone: "success", text: "Saved." });
    } catch (error) {
      setMessage({ tone: "error", text: error.message });
    } finally {
      setSaving(null);
    }
  }

  const saveColumns = (what, columns) => save(what, columns, saveChanges(row.id, columns));

  function renderBox(field) {
    const checked = Boolean(row[field.key]);

    return (
      <button
        type="button"
        aria-pressed={checked}
        className={`admin-record__check${checked ? " is-checked" : ""}`}
        disabled={!field.editable || saving === field.key}
        onClick={() => saveColumns(field.key, { [field.key]: !checked })}
      >
        <span className={`admin-check ${checked ? "admin-check--on" : "admin-check--off"}`}>{checked ? "✓" : "✕"}</span>
        {field.label.replace(/ ✓$/, "")}
      </button>
    );
  }

  function renderField(field) {
    const date = field.input === "checkbox" ? byKey.get(`${field.key}_date`) : null;
    const shown = date || field;
    const id = `admin-field-${shown.key}`;
    const value = shown.key in edits ? edits[shown.key] : row[shown.key];
    const isWide = ["textarea", "multiselect"].includes(field.input);

    return (
      <div key={field.key} className={`admin-field${isWide ? " admin-field--wide" : ""}`}>
        {field.input === "checkbox" ? renderBox(field) : null}
        {shown.input === "checkbox" ? null : (
          <>
            <label htmlFor={id}>
              {shown.label}
              {shown.input === "url" && /^https?:\/\/\S+$/.test(value || "") ? (
                <a href={value} target="_blank" rel="noreferrer">
                  Open ↗
                </a>
              ) : null}
            </label>
            {shown.editable ? (
              <FieldInput field={shown} id={id} value={value} onChange={(next) => edit(shown.key, next)} />
            ) : (
              <span id={id} className="admin-record__value">
                {shownValue(shown, value)}
              </span>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="admin-detail">
      <form
        onSubmit={(event) => {
          event.preventDefault();

          if (dirty) {
            saveColumns("form", edits);
          }
        }}
      >
        <div className="admin-detail__header">
          <h1 className="admin-detail__title">{row.title || "Untitled release"}</h1>
          <span className="admin-detail__kind">{KIND_LABELS[row.kind] || row.kind}</span>
        </div>

        {groupsOf(fields).map(([group, groupFields]) => (
          <details
            key={group}
            className="admin-detail__section"
            open={
              !RARELY_USED[row.kind]?.includes(group) || groupFields.some((field) => !isBlank(initialRow[field.key]))
            }
          >
            <summary className="admin-detail__section-title">{group}</summary>
            <div className="admin-field-grid">
              {groupFields.filter((field) => !isUnderBox(field)).map(renderField)}
            </div>
            {group === "Assets" ? (
              <ReleaseFiles
                row={row}
                isSaving={Boolean(saving)}
                onSave={(file) => save("files", {}, saveFile(row.id, file))}
              />
            ) : null}
          </details>
        ))}

        <div className="admin-record__bar">
          <div className="admin-actions">
            <button type="submit" disabled={!dirty || Boolean(saving)}>
              {saving === "form" ? "Saving…" : "Save release"}
            </button>
            {dirty ? (
              <button type="button" className="admin-ghost-button" onClick={() => setEdits({})}>
                Undo {dirty === 1 ? "1 change" : `${dirty} changes`}
              </button>
            ) : null}
            <Link href="/admin/releases?view=upcoming">Back to releases</Link>
            {message ? (
              <div role="status" className={`admin-banner admin-banner--${message.tone}`}>
                {message.text}
              </div>
            ) : null}
          </div>
        </div>
      </form>
      {canRemove ? <RemoveRelease row={row} /> : null}
    </div>
  );
}
