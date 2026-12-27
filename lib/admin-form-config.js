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
const showIfSingle = (values) => values.releaseType === "single";
const showIfAlbum = (values) => values.releaseType === "album";
const showIfWaterfall = (values) =>
  values.releaseType === "single" && values.waterfallRelease === "Yes";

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
  { key: "explicit", label: "Explicit?", input: "select", options: EXPLICIT_OPTIONS, section: RELEASE_SECTION },
  { key: "waterfallRelease", label: "Waterfall Release?", input: "select", options: WATERFALL_OPTIONS, section: RELEASE_SECTION, showIf: showIfSingle },
  { key: "waterfallTracklist", label: "Waterfall Track Order", input: "textarea", section: RELEASE_SECTION, showIf: showIfWaterfall },
  { key: "tracklist", label: "Tracklist", input: "textarea", section: RELEASE_SECTION, showIf: showIfAlbum },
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
export function getAdminFormErrors(kind, values) {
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

// Release schedule row -> admin form values matching the public forms' payload
// keys.
export function buildFormValues(row) {
  const releaseType = /single/i.test(row.release_type || "") ? "single" : "album";

  const shared = {
    title: row.title || "",
    mainArtists: row.display_artist || "",
    featuredArtists: row.featured_artists || "",
    releaseDate: row.release_date || "",
    audioFileLink: row.audio_files_url || "",
    lyricsUrl: "",
    coverArtUrl: "",
    notes: row.notes || "",
    status: row.status || ""
  };

  if (row.kind === "video") {
    return {
      ...shared,
      productVersions: row.product_versions,
      distributor: row.distributor || "",
      videoLink: row.video_url || "",
      videoDsps: row.video_dsps,
      releaseTime: row.release_time || "",
      premiereDate: row.premiere_date || "",
      premiereTime: row.premiere_time || "",
      adultContent: row.video_18_plus || "",
      videoDescription: row.video_description || "",
      keywords: row.keywords || ""
    };
  }

  if (row.kind === "publishing") {
    return {
      ...shared,
      releaseVersion: row.release_version || "",
      labelInfo: row.label_name || "",
      altsStems: row.alts_stems,
      dealType: row.deal_types,
      creationDate: row.creation_date || "",
      ahWritersSplits: row.ah_writers_splits || "",
      tpWritersSplits: row.tp_writers_splits || "",
      ahWritersPubInfo: row.ah_writers_pub_info || "",
      tpWritersPubInfo: row.tp_writers_pub_info || "",
      isrc: row.isrc || "",
      containsSample: row.contains_sample || "",
      sampleTitleWriters: row.sample_writers || ""
    };
  }

  // Mirrors the public form's convention: for singles the Tracklist property
  // holds the waterfall track order. Stored numbering is stripped so the
  // server-side renumbering doesn't double up.
  const tracklistText = String(row.tracklist || "")
    .split("\n")
    .map((line) => line.replace(/^\s*\d+\.\s*/, ""))
    .join("\n")
    .trim();

  return {
    ...shared,
    releaseType,
    labelName: row.label_name || "",
    pLine: row.p_line || "",
    releaseVersion: row.release_version || "",
    tracklist: releaseType === "album" ? tracklistText : "",
    explicit: row.explicit || "Non-Explicit",
    dealTags: row.tags,
    distributor: row.distribution[0] || "",
    mainGenre: row.main_genre || "",
    subGenre: row.sub_genre || "",
    secondaryGenre: row.secondary_genre || "",
    secondarySubGenre: row.secondary_sub_genre || "",
    preorderDate: row.pre_order_date || "",
    recordingDate: row.recording_date || "",
    socialReleaseDate: row.socials_release_date || "",
    dolbyAtmosLink: row.dolby_atmos_url || "",
    appleMotionArtLink: row.motion_art_url || "",
    waterfallRelease: row.waterfall || "",
    waterfallTracklist: releaseType === "single" ? tracklistText : "",
    writersSplits: row.writers_splits || "",
    publisherInformation: row.publisher_information || "",
    producerCredits: row.other_credits || "",
    productVersion: row.product_versions[0] || ""
  };
}
