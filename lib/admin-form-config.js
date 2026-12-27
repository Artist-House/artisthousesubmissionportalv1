import {
  ADULT_VIDEO_OPTIONS,
  ALTS_STEMS_OPTIONS,
  CONTAINS_SAMPLE_OPTIONS,
  DEAL_TAG_OPTIONS,
  DEAL_TYPE_OPTIONS,
  DISTRIBUTOR_OPTIONS,
  EXPLICIT_OPTIONS,
  GENRE_OPTIONS,
  PRODUCT_VERSION_OPTIONS,
  STATUS_OPTIONS,
  VIDEO_DSP_OPTIONS,
  VIDEO_PRODUCT_OPTIONS,
  WATERFALL_OPTIONS
} from "@/lib/release-config";

// Field definitions that drive the admin detail/create forms. Each field is
// { key, label, input, options?, section }; the form renders whatever the
// active kind declares. Field sets mirror the public submission forms — the
// video form intentionally has no free-text "Type of release" field, only the
// "Please select what applies to this release" dropdown.

const WORKFLOW_SECTION = "Workflow";
const RELEASE_SECTION = "Release";
const TIMELINE_SECTION = "Timeline";
const ASSETS_SECTION = "Assets";
const CREDITS_SECTION = "Credits";

// Conditional visibility and required-field rules mirror the public
// submission forms' logic (see components/portal-app.js + lib/validation.js).
// Most releases from before the portal have no type: they show both sets.
const showIfSingle = (values) => values.releaseType !== "album";
const showIfWaterfall = (values) => showIfSingle(values) && values.waterfallRelease === "Yes";
const showIfTracklist = (values) => values.releaseType !== "single" && !showIfWaterfall(values);

export const AUDIO_FIELDS = [
  { key: "status", label: "Status", input: "select", options: STATUS_OPTIONS, section: WORKFLOW_SECTION },
  { key: "productVersion", label: "Product Version", input: "select", options: PRODUCT_VERSION_OPTIONS, section: WORKFLOW_SECTION },
  { key: "dealTags", label: "Tags", input: "multiselect", options: DEAL_TAG_OPTIONS, section: WORKFLOW_SECTION },
  { key: "distributor", label: "Distribution", input: "select-or-text", options: DISTRIBUTOR_OPTIONS, section: WORKFLOW_SECTION },
  { key: "releaseType", label: "Type of Release", input: "select", options: ["album", "single"], optionLabels: { album: "Album / EP", single: "Single" }, section: RELEASE_SECTION },
  { key: "title", label: "Release Title", input: "text", section: RELEASE_SECTION, required: true },
  { key: "mainArtists", label: "Display Artist", input: "text", section: RELEASE_SECTION, required: true },
  { key: "featuredArtists", label: "Featured Artist(s)", input: "text", section: RELEASE_SECTION, showIf: showIfSingle },
  { key: "labelName", label: "Label Name", input: "text", section: RELEASE_SECTION },
  { key: "pLine", label: "P-Line", input: "text", section: RELEASE_SECTION, required: true },
  { key: "releaseVersion", label: "Release Version", input: "text", section: RELEASE_SECTION, showIf: showIfSingle },
  { key: "explicit", label: "Explicit?", input: "select", options: [...EXPLICIT_OPTIONS, "Clean"], section: RELEASE_SECTION },
  { key: "waterfallRelease", label: "Waterfall Release?", input: "select", options: WATERFALL_OPTIONS, section: RELEASE_SECTION, showIf: showIfSingle },
  { key: "waterfallTracklist", label: "Waterfall Track Order", input: "textarea", section: RELEASE_SECTION, showIf: showIfWaterfall },
  { key: "tracklist", label: "Tracklist", input: "textarea", section: RELEASE_SECTION, showIf: showIfTracklist },
  { key: "mainGenre", label: "Main Genre", input: "select-or-text", options: GENRE_OPTIONS, section: TIMELINE_SECTION, required: true },
  { key: "subGenre", label: "Sub Genre", input: "select-or-text", options: GENRE_OPTIONS, section: TIMELINE_SECTION },
  { key: "secondaryGenre", label: "Secondary Genre", input: "select-or-text", options: GENRE_OPTIONS, section: TIMELINE_SECTION },
  { key: "secondarySubGenre", label: "Secondary Sub Genre", input: "select-or-text", options: GENRE_OPTIONS, section: TIMELINE_SECTION },
  { key: "releaseDate", label: "Release Date", input: "date", section: TIMELINE_SECTION, required: true },
  { key: "preorderDate", label: "Pre-Order Date", input: "date", section: TIMELINE_SECTION },
  { key: "recordingDate", label: "Recording Date", input: "date", section: TIMELINE_SECTION },
  { key: "socialReleaseDate", label: "Social's Release Date", input: "date", section: TIMELINE_SECTION },
  { key: "audioFileLink", label: "Audio File(s) Link", input: "url", section: ASSETS_SECTION },
  { key: "lyricsUrl", label: "Lyrics URL", input: "url", section: ASSETS_SECTION },
  { key: "coverArtUrl", label: "Cover Art URL", input: "url", section: ASSETS_SECTION },
  { key: "dolbyAtmosLink", label: "Dolby Atmos Mix(s)", input: "url", section: ASSETS_SECTION },
  { key: "appleMotionArtLink", label: "Apple Motion Art", input: "url", section: ASSETS_SECTION },
  { key: "writersSplits", label: "Writer(s)/Splits", input: "textarea", section: CREDITS_SECTION },
  { key: "publisherInformation", label: "Publisher Information", input: "textarea", section: CREDITS_SECTION },
  { key: "producerCredits", label: "Producers/Other Credits", input: "textarea", section: CREDITS_SECTION },
  { key: "notes", label: "Notes", input: "textarea", section: CREDITS_SECTION }
];

export const VIDEO_FIELDS = [
  { key: "status", label: "Status", input: "select", options: STATUS_OPTIONS, section: WORKFLOW_SECTION },
  { key: "title", label: "Release Title", input: "text", section: RELEASE_SECTION, required: true },
  { key: "mainArtists", label: "Display Artist", input: "text", section: RELEASE_SECTION, required: true },
  { key: "featuredArtists", label: "Featured Artist(s)", input: "text", section: RELEASE_SECTION },
  { key: "productVersions", label: "Please select what applies to this release", input: "multiselect", options: VIDEO_PRODUCT_OPTIONS, section: RELEASE_SECTION },
  { key: "distributor", label: "Distributor", input: "text", section: RELEASE_SECTION },
  { key: "videoDsps", label: "Video DSPs", input: "multiselect", options: VIDEO_DSP_OPTIONS, section: RELEASE_SECTION },
  { key: "adultContent", label: "Is this video 18+?", input: "select", options: ADULT_VIDEO_OPTIONS, section: RELEASE_SECTION },
  { key: "releaseDate", label: "Release Date", input: "date", section: TIMELINE_SECTION },
  { key: "releaseTime", label: "Release Time", input: "text", section: TIMELINE_SECTION },
  { key: "premiereDate", label: "Premiere Page Release Date", input: "date", section: TIMELINE_SECTION },
  { key: "premiereTime", label: "Premiere Page Release Time", input: "text", section: TIMELINE_SECTION },
  { key: "videoLink", label: "Video Link", input: "url", section: ASSETS_SECTION },
  { key: "videoDescription", label: "Video Description", input: "textarea", section: CREDITS_SECTION },
  { key: "keywords", label: "Keywords", input: "textarea", section: CREDITS_SECTION },
  { key: "notes", label: "Notes", input: "textarea", section: CREDITS_SECTION }
];

export const PUBLISHING_FIELDS = [
  { key: "status", label: "Status", input: "select", options: STATUS_OPTIONS, section: WORKFLOW_SECTION },
  { key: "title", label: "Release Title", input: "text", section: RELEASE_SECTION, required: true },
  { key: "releaseVersion", label: "Release Version", input: "text", section: RELEASE_SECTION },
  { key: "mainArtists", label: "Display Artist", input: "text", section: RELEASE_SECTION, required: true },
  { key: "featuredArtists", label: "Featured Artist(s)", input: "text", section: RELEASE_SECTION },
  { key: "labelInfo", label: "Label Name", input: "text", section: RELEASE_SECTION },
  { key: "altsStems", label: "Alts/Stems", input: "multiselect", options: ALTS_STEMS_OPTIONS, section: RELEASE_SECTION },
  { key: "dealType", label: "Deal Type", input: "multiselect", options: DEAL_TYPE_OPTIONS, section: RELEASE_SECTION },
  { key: "releaseDate", label: "Release Date", input: "date", section: TIMELINE_SECTION },
  { key: "creationDate", label: "Creation Date", input: "date", section: TIMELINE_SECTION },
  { key: "audioFileLink", label: "Audio File(s) Link", input: "url", section: ASSETS_SECTION },
  { key: "lyricsUrl", label: "Lyrics URL", input: "url", section: ASSETS_SECTION },
  { key: "coverArtUrl", label: "Cover Art URL", input: "url", section: ASSETS_SECTION },
  { key: "ahWritersSplits", label: "AH Writer(s) & Splits", input: "textarea", section: CREDITS_SECTION },
  { key: "ahWritersPubInfo", label: "AH Writer(s) Pub Info", input: "textarea", section: CREDITS_SECTION },
  { key: "tpWritersSplits", label: "TP Writer(s) & Splits", input: "textarea", section: CREDITS_SECTION },
  { key: "tpWritersPubInfo", label: "TP Writer(s) Pub Info", input: "textarea", section: CREDITS_SECTION },
  { key: "isrc", label: "ISRC", input: "text", section: CREDITS_SECTION },
  { key: "containsSample", label: "Contains Sample", input: "select", options: CONTAINS_SAMPLE_OPTIONS, section: CREDITS_SECTION },
  { key: "sampleTitleWriters", label: "Sample Title & Writers", input: "textarea", section: CREDITS_SECTION },
  { key: "notes", label: "Notes", input: "textarea", section: CREDITS_SECTION }
];

export const FIELDS_BY_KIND = {
  audio: AUDIO_FIELDS,
  video: VIDEO_FIELDS,
  publishing: PUBLISHING_FIELDS
};

export const KIND_LABELS = {
  audio: "Audio / Distribution",
  video: "Video Release",
  publishing: "Publishing"
};

// Same required-field and cross-field rules as the public submission forms.
// When editing, `saved` is what the release has now: gaps it already had don't
// stop someone from changing something else.
export function getAdminFormErrors(kind, values, saved = null) {
  const errors = findFormErrors(kind, values);

  for (const key of Object.keys(saved ? findFormErrors(kind, saved) : {})) {
    delete errors[key];
  }

  return errors;
}

function findFormErrors(kind, values) {
  const errors = {};
  const fields = FIELDS_BY_KIND[kind] || [];

  for (const field of fields) {
    if (!field.required) {
      continue;
    }

    if (field.showIf && !field.showIf(values)) {
      continue;
    }

    const value = values[field.key];

    if (Array.isArray(value) ? !value.length : !String(value || "").trim()) {
      errors[field.key] = `${field.label} is required.`;
    }
  }

  if (kind === "audio") {
    if (values.releaseType === "album" && !String(values.tracklist || "").trim()) {
      errors.tracklist = "Tracklist is required for Album / EP submissions.";
    }

    if (values.releaseType === "single" && !["Yes", "No"].includes(values.waterfallRelease)) {
      errors.waterfallRelease = "Please select whether this is a waterfall release.";
    }

    if (
      values.releaseType === "single" &&
      values.waterfallRelease === "Yes" &&
      !String(values.waterfallTracklist || "").trim()
    ) {
      errors.waterfallTracklist = "Please provide the waterfall track order.";
    }
  }

  return errors;
}

// The release schedule column behind each form field. Cover art and lyrics are
// files, so their URL fields have none: a link typed there is added as a file.
const COLUMN_BY_KEY = {
  adultContent: "video_18_plus",
  ahWritersPubInfo: "ah_writers_pub_info",
  ahWritersSplits: "ah_writers_splits",
  altsStems: "alts_stems",
  appleMotionArtLink: "motion_art_url",
  audioFileLink: "audio_files_url",
  containsSample: "contains_sample",
  creationDate: "creation_date",
  dealTags: "tags",
  dealType: "deal_types",
  distributor: "distributor",
  dolbyAtmosLink: "dolby_atmos_url",
  explicit: "explicit",
  featuredArtists: "featured_artists",
  isrc: "isrc",
  keywords: "keywords",
  labelInfo: "label_name",
  labelName: "label_name",
  mainArtists: "display_artist",
  mainGenre: "main_genre",
  notes: "notes",
  pLine: "p_line",
  premiereDate: "premiere_date",
  premiereTime: "premiere_time",
  preorderDate: "pre_order_date",
  producerCredits: "other_credits",
  productVersion: "product_versions",
  productVersions: "product_versions",
  publisherInformation: "publisher_information",
  recordingDate: "recording_date",
  releaseDate: "release_date",
  releaseTime: "release_time",
  releaseType: "release_type",
  releaseVersion: "release_version",
  sampleTitleWriters: "sample_writers",
  secondaryGenre: "secondary_genre",
  secondarySubGenre: "secondary_sub_genre",
  socialReleaseDate: "socials_release_date",
  status: "status",
  subGenre: "sub_genre",
  title: "title",
  tpWritersPubInfo: "tp_writers_pub_info",
  tpWritersSplits: "tp_writers_splits",
  tracklist: "tracklist",
  videoDescription: "video_description",
  videoDsps: "video_dsps",
  videoLink: "video_url",
  waterfallRelease: "waterfall",
  waterfallTracklist: "tracklist",
  writersSplits: "writers_splits"
};

export function columnOf(kind, key) {
  return kind === "audio" && key === "distributor" ? "distribution" : COLUMN_BY_KEY[key];
}

export function hasField(kind, key) {
  return (FIELDS_BY_KIND[kind] || []).some((field) => field.key === key);
}

// Release schedule row -> admin form values. A field that's blank on the
// release is blank here too, never a guess: what the form shows is what's saved.
export function buildFormValues(row) {
  const values = {};

  for (const field of FIELDS_BY_KIND[row.kind]) {
    const value = row[columnOf(row.kind, field.key)];

    if (field.input === "multiselect") {
      values[field.key] = value || [];
    } else {
      // Two audio fields offer one choice where the schedule keeps a list.
      values[field.key] = (Array.isArray(value) ? value[0] : value) || "";
    }
  }

  if (row.kind === "audio") {
    // For singles, the Tracklist property holds the waterfall track order, as in
    // the public form. The numbering is added back when it's saved.
    const tracklist = values.tracklist
      .split("\n")
      .map((line) => line.replace(/^\s*\d+\.\s*/, ""))
      .join("\n")
      .trim();

    if (values.releaseType) {
      values.releaseType = /single/i.test(values.releaseType) ? "single" : "album";
    }

    values.tracklist = values.releaseType === "single" ? "" : tracklist;
    values.waterfallTracklist = values.releaseType === "album" ? "" : tracklist;
  }

  return values;
}

// What someone changed in the form, and nothing else. A field that isn't shown
// can't have been changed on purpose.
export function changedValues(kind, before, after) {
  const changes = {};

  for (const field of FIELDS_BY_KIND[kind] || []) {
    if (field.showIf && !field.showIf(after)) {
      continue;
    }

    if (JSON.stringify(before[field.key]) !== JSON.stringify(after[field.key])) {
      changes[field.key] = after[field.key];
    }
  }

  return changes;
}
