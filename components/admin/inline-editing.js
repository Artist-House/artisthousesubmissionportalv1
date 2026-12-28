"use client";

import { useRef, useState } from "react";
import CellValue from "@/components/admin/cell-value";
import FieldInput from "@/components/admin/field-input";
import { useProperties } from "@/components/admin/properties-context";
import { saveChanges, SCHEDULE_CATCHING_UP } from "@/components/admin/save-changes";

// One cell while it's being edited. Leaving it saves, and so does Enter, except
// in a box of text, where it starts a new line. Picking from a list saves too.
// Escape calls onDone without a value: nothing is saved.
function CellEditor({ property, value: initialValue, onDone }) {
  const [value, setValue] = useState(initialValue);
  const doneRef = useRef(false);
  const isList = property.input === "multiselect";

  function finish(result) {
    // Closing the editor makes it lose focus, which lands here again.
    if (!doneRef.current) {
      doneRef.current = true;
      onDone(result);
    }
  }

  return (
    <div
      className="admin-cell-editor"
      tabIndex={-1}
      ref={(element) => {
        if (isList && element && !element.contains(document.activeElement)) {
          element.focus();
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          finish(value);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          finish();
        } else if (event.key === "Enter" && !isList && event.target.tagName !== "TEXTAREA") {
          finish(value);
        }
      }}
    >
      <FieldInput
        field={property}
        id="admin-cell"
        value={value}
        autoFocus
        onChange={(next) => {
          setValue(next);

          if (property.input === "select") {
            finish(next);
          }
        }}
      />
    </div>
  );
}

// Editing in a list of releases. `patchRow` puts values on a release in it.
// Removed releases are only shown (`readOnly`).
export function useInlineEditing(patchRow, { readOnly = false } = {}) {
  const { getProperty } = useProperties();
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState("");

  async function save(row, key, value) {
    setNotice("");
    patchRow(row.id, { [key]: value });

    try {
      const { row: fresh, syncWarning } = await saveChanges(row.id, { [key]: value });

      patchRow(row.id, fresh);
      setNotice(syncWarning ? SCHEDULE_CATCHING_UP : "");
    } catch (error) {
      patchRow(row.id, { [key]: row[key] });

      if (typeof value === "boolean") {
        setNotice(error.message);
      } else {
        // What was typed isn't lost: the cell opens again with it.
        setNotice(`Not saved: ${error.message.replace(/\.$/, "")}. Change it, or press Escape to leave it as it was.`);
        setEditing((current) => current || { rowId: row.id, key, value });
      }
    }
  }

  function renderCell(row, column) {
    const property = getProperty(column.key);
    const isEditable = Boolean(property?.editable) && !readOnly;
    const value = row[column.key];

    if (isEditable && property.input === "checkbox") {
      return (
        <td key={column.key}>
          <button
            type="button"
            className="admin-check-toggle"
            title={`Click to ${value ? "uncheck" : "check"} ${column.label}`}
            onClick={() => save(row, column.key, !value)}
          >
            <CellValue column={column} row={row} />
          </button>
        </td>
      );
    }

    if (!isEditable) {
      return (
        <td key={column.key}>
          <CellValue column={column} row={row} options={property?.options} />
        </td>
      );
    }

    if (editing?.rowId === row.id && editing.key === column.key) {
      return (
        <td key={column.key}>
          <CellEditor
            property={property}
            value={editing.value}
            onDone={(next) => {
              setEditing(null);
              setNotice("");

              // Clicking into a cell and out again isn't an edit.
              if (next !== undefined && JSON.stringify(next) !== JSON.stringify(value)) {
                save(row, column.key, next);
              }
            }}
          />
        </td>
      );
    }

    const edit = () => setEditing({ rowId: row.id, key: column.key, value });

    return (
      <td key={column.key} className="admin-table__editable" title="Double-click to edit" onDoubleClick={edit}>
        <CellValue column={column} row={row} options={property.options} />
        {/* A link fills its cell, and clicking it opens it. */}
        <button type="button" className="admin-cell-edit" aria-label={`Edit ${column.label}`} onClick={edit}>
          ✎
        </button>
      </td>
    );
  }

  return {
    renderCell,
    notice: notice ? (
      <div role="status" className="admin-banner admin-notice">
        {notice}
      </div>
    ) : null
  };
}
