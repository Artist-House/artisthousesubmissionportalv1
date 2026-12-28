import "server-only";

import { GENRE_OPTIONS, VIDEO_PRODUCT_OPTIONS } from "@/lib/release-config";
import { editsInBeacon, listArtists } from "@/lib/release-schedule";
import { getSharedDb } from "@/lib/shared-db";

// The schedule's own list of its fields: what each column is called, its type,
// the choices it offers and, until Notion is gone, which Notion property it is.
// The release page, the lists and their filters are all built from it.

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

const INPUT_BY_FIELD_TYPE = {
  text: "text",
  long_text: "textarea",
  url: "url",
  checkbox: "checkbox",
  date: "date",
  select: "select",
  tags: "multiselect",
  artist: "select"
};

// Offered while typing. Anything else can be typed too.
const SUGGESTIONS = {
  main_genre: GENRE_OPTIONS,
  sub_genre: GENRE_OPTIONS,
  secondary_genre: GENRE_OPTIONS,
  secondary_sub_genre: GENRE_OPTIONS,
  release_type: ["Single", "Album / EP"],
  video_type: VIDEO_PRODUCT_OPTIONS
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
    render: RENDER_BY_VIEW_TYPE[type] || "text"
  };
}

// The same list for the screens. Notion doesn't take edits to a field it hasn't
// got, such as the link to an artist on Drop's roster.
export async function describeFields() {
  const [fields, inBeacon, artists] = await Promise.all([loadFields(), editsInBeacon(), listArtists()]);

  return fields.map((field) => {
    const options =
      field.type === "artist" ? artists.map(({ id, name }) => ({ value: id, label: name })) : field.options;

    return {
      ...fieldToViewProperty(field),
      group: field.field_group,
      input: INPUT_BY_FIELD_TYPE[field.type],
      editable: field.editable && (inBeacon || Boolean(field.notion_property_id)),
      options: options.length ? options : undefined,
      suggestions: SUGGESTIONS[field.column_name]
    };
  });
}
