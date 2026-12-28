"use client";

import Link from "next/link";
import { KIND_LABELS } from "@/lib/admin-form-config";

export function formatDate(value) {
  if (!value) {
    return "—";
  }

  const [year, month, day] = String(value).slice(0, 10).split("-");

  if (!year || !month || !day) {
    return String(value);
  }

  return `${month}/${day}/${year}`;
}

export function releaseHref(row) {
  return `/admin/releases/${encodeURIComponent(row.id)}`;
}

export function statusBadgeClass(value) {
  const slug = String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");

  return `admin-badge admin-badge--status-${slug}`;
}

export default function CellValue({ column, row, options }) {
  const value = row[column.key];

  switch (column.render) {
    case "link":
      return (
        <Link href={releaseHref(row)} className="admin-table__link">
          {value || "Untitled release"}
        </Link>
      );
    case "date":
      return formatDate(value);
    case "kind":
      return KIND_LABELS[value] || "—";
    case "url":
      return value ? (
        <a
          href={value}
          target="_blank"
          rel="noreferrer"
          className="admin-table__link admin-table__clip"
          onClick={(event) => event.stopPropagation()}
          title={value}
        >
          {value}
        </a>
      ) : (
        "—"
      );
    case "relation":
      return value ? options?.find((option) => option.value === value)?.label || "Linked" : "—";
    case "badge":
      return value ? <span className={statusBadgeClass(value)}>{value}</span> : "—";
    case "tags":
      return Array.isArray(value) && value.length ? value.join(", ") : "—";
    case "check":
      return value ? (
        <span className="admin-check admin-check--on">✓</span>
      ) : (
        <span className="admin-check admin-check--off">✕</span>
      );
    default:
      return value ? (
        <span className="admin-table__clip" title={String(value)}>
          {String(value)}
        </span>
      ) : (
        "—"
      );
  }
}
