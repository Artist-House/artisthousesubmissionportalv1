"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { useInlineEditing } from "@/components/admin/inline-editing";
import { useProperties } from "@/components/admin/properties-context";
import { useViewRows } from "@/components/admin/use-view-rows";

function groupLabel(row, property) {
  const value = row[property.key];

  if (Array.isArray(value)) {
    return value.length ? value.join(", ") : "No value";
  }

  if (typeof value === "boolean") {
    return value ? property.label : `No ${property.label}`;
  }

  return String(value || "").trim() || "No value";
}

export default function ViewTable({ config, updateConfig }) {
  const { getProperty } = useProperties();
  const [page, setPage] = useState(1);
  const grouped = Boolean(config.groupBy);
  const { rows, total, isLoading, error, patchRow } = useViewRows(config, {
    page: grouped ? 1 : page,
    pageSize: grouped ? 1000 : 50
  });
  const { notice, renderCell } = useInlineEditing(patchRow);
  const resizeRef = useRef(null);

  const columns = useMemo(
    () =>
      (config.visibleProperties || [])
        .map((key) => getProperty(key))
        .filter(Boolean),
    [config.visibleProperties, getProperty]
  );

  const groups = useMemo(() => {
    if (!grouped) {
      return [{ label: null, rows }];
    }

    const property = getProperty(config.groupBy);

    if (!property) {
      return [{ label: null, rows }];
    }

    const map = new Map();

    for (const row of rows) {
      const label = groupLabel(row, property);

      if (!map.has(label)) {
        map.set(label, []);
      }

      map.get(label).push(row);
    }

    return [...map.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([label, groupRows]) => ({ label, rows: groupRows }));
  }, [rows, grouped, config.groupBy]);

  function columnWidth(key) {
    return config.columnWidths?.[key];
  }

  function startResize(event, key) {
    event.preventDefault();
    event.stopPropagation();

    const startX = event.clientX;
    const startWidth = event.currentTarget.parentElement.offsetWidth;

    function onMove(moveEvent) {
      const width = Math.max(80, startWidth + (moveEvent.clientX - startX));

      resizeRef.current = { key, width };
      moveEvent.preventDefault();

      const th = document.querySelector(`th[data-column="${key}"]`);

      if (th) {
        th.style.width = `${width}px`;
        th.style.minWidth = `${width}px`;
      }
    }

    function onUp() {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);

      if (resizeRef.current?.key === key) {
        updateConfig({
          columnWidths: { ...(config.columnWidths || {}), [key]: resizeRef.current.width }
        });
        resizeRef.current = null;
      }
    }

    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  }

  const totalPages = grouped ? 1 : Math.max(1, Math.ceil(total / 50));

  return (
    <div>
      <div className="admin-toolbar">
        <span className="admin-count">{total} releases</span>
        <Link href="/admin/releases/new" className="admin-ghost-button">
          + New record
        </Link>
      </div>

      {error ? <div className="admin-banner admin-banner--error">{error}</div> : null}
      {notice}

      <div className="admin-table-wrap">
        {isLoading ? (
          <div className="admin-loading">Loading records…</div>
        ) : rows.length === 0 ? (
          <div className="admin-empty">No records match this view.</div>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th
                    key={column.key}
                    data-column={column.key}
                    style={
                      columnWidth(column.key)
                        ? { width: columnWidth(column.key), minWidth: columnWidth(column.key) }
                        : undefined
                    }
                  >
                    {column.label}
                    <span
                      className="admin-th-resize"
                      onMouseDown={(event) => startResize(event, column.key)}
                    />
                  </th>
                ))}
              </tr>
            </thead>
            {groups.map((group) => (
              <tbody key={group.label ?? "__all__"}>
                {group.label !== null ? (
                  <tr className="admin-table__group">
                    <td colSpan={columns.length}>
                      {group.label} · {group.rows.length}
                    </td>
                  </tr>
                ) : null}
                {group.rows.map((row) => (
                  <tr key={row.id}>
                    {columns.map((column) => renderCell(row, column))}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        )}
      </div>

      {!grouped && totalPages > 1 ? (
        <div className="admin-pagination">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            ← Prev
          </button>
          <span className="admin-count">
            Page {page} of {totalPages}
          </span>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
            Next →
          </button>
        </div>
      ) : null}
    </div>
  );
}
