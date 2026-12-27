import "server-only";

import { getSharedDb } from "@/lib/shared-db";

// The schedule's own list of its fields: what each column is called, its type,
// the choices it offers and, until Notion is gone, which Notion property it is.

const VIEW_TYPE_BY_FIELD_TYPE = {
  url: "url",
  checkbox: "checkbox",
  date: "date",
  select: "select",
  tags: "multiselect",
  artist: "relation",
  timestamp: "timestamp"
};

const RENDER_BY_VIEW_TYPE = {
  checkbox: "check",
  date: "date",
  timestamp: "date",
  select: "badge",
  multiselect: "tags",
  url: "url",
  relation: "relation"
};

let cache = { at: 0, fields: [] };

async function rowsOf(query) {
  const { data, error } = await query;

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function loadFields() {
  if (cache.fields.length && Date.now() - cache.at < 60000) {
    return cache.fields;
  }

  const db = getSharedDb();
  const [fields, options] = await Promise.all([
    rowsOf(db.from("release_fields").select("*").eq("visible", true).order("sort_order")),
    rowsOf(db.from("release_field_options").select("*").eq("active", true).order("sort_order"))
  ]);

  cache = {
    at: Date.now(),
    fields: fields.map((field) => ({
      ...field,
      options: options
        .filter((option) => option.column_name === field.column_name)
        .map((option) => option.value)
    }))
  };

  return cache.fields;
}

export function fieldToViewProperty(field) {
  const type = VIEW_TYPE_BY_FIELD_TYPE[field.type] || "text";

  return {
    key: field.column_name,
    label: field.label,
    type,
    render: RENDER_BY_VIEW_TYPE[type] || "text",
    options: field.options.length ? field.options : undefined
  };
}
