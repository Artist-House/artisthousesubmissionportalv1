// Declarative definitions of the internal release-schedule views. Each view is a
// set of filters + the columns that apply to it (column lists mirror the
// corresponding Notion views); lib/release-schedule.js translates them into
// queries and the admin table renders whatever columns a view declares.
//
// Columns are those of `releases_view` in the shared Artist House database.
// Status values are exact: "Not started", "In progress", etc.

export const ADMIN_TIMEZONE = "America/New_York";

function formatInAdminTimezone(date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ADMIN_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}

export function todayInAdminTimezone() {
  return formatInAdminTimezone(new Date());
}

export function monthAgoInAdminTimezone() {
  const date = new Date();

  date.setDate(date.getDate() - 30);

  return formatInAdminTimezone(date);
}

export function nextFridayInAdminTimezone() {
  const now = new Date();

  for (let offset = 0; offset < 8; offset += 1) {
    const candidate = new Date(now.getTime() + offset * 24 * 60 * 60 * 1000);
    const weekday = new Intl.DateTimeFormat("en-US", {
      timeZone: ADMIN_TIMEZONE,
      weekday: "short"
    }).format(candidate);

    if (weekday === "Fri") {
      return formatInAdminTimezone(candidate);
    }
  }

  return todayInAdminTimezone();
}

const ACTIVE_STATUSES = ["Delivered", "In progress", "Scheduled"];
const TAKEN_DOWN_STATUSES = ["Taken Down", "Taken Down (Manually)"];

// Shorthand column builders.
const col = (key, label, render = "text") => ({ key, label, render });

const TITLE = col("title", "Release Title", "link");
const ARTIST = col("display_artist", "Display Artist");
const STATUS = col("status", "Status", "badge");
const RELEASE_DATE = col("release_date", "Release Date", "date");
const KIND = col("kind", "Submission Type", "kind");

const BASE_COLUMNS = [
  TITLE,
  ARTIST,
  RELEASE_DATE,
  STATUS,
  col("distribution", "Distribution", "tags"),
  col("tags", "Tags", "tags")
];

// Mirrors the Notion "Upcoming Releases" view's shown properties.
const UPCOMING_COLUMNS = [
  TITLE,
  col("missing_assets", "Missing Assets"),
  STATUS,
  RELEASE_DATE,
  ARTIST,
  col("assets_due_date", "Assets Due Date", "date"),
  col("product_versions", "Product Version", "tags"),
  col("tags", "Tags", "tags"),
  col("publishing_tag", "Publishing Tag"),
  col("distribution", "Distribution", "tags"),
  col("notes", "Notes"),
  col("ar_admin_clearance", "A&R Admin Clearance", "check"),
  col("has_master_audio", "Master Audio File ✓", "check"),
  col("has_cover_art", "Cover Art ✓", "check"),
  col("has_label_copy", "Product Label Copy ✓", "check"),
  col("disco_listening_url", "DISCO Listening Link", "url"),
  col("disco_download_url", "DISCO Download Link", "url"),
  col("embed_code", "Embed Code"),
  col("upc", "UPC"),
  col("catalog_number", "Catalog #"),
  col("isrc", "ISRC"),
  col("main_genre", "Main Genre"),
  col("sub_genre", "Sub Genre"),
  col("secondary_genre", "Secondary Genre"),
  col("secondary_sub_genre", "Secondary Sub Genre"),
  col("tracklist", "Tracklist"),
  col("artist_id", "Artist", "relation"),
  KIND,
  col("release_type", "Type of Release (Audio)")
];

// Mirrors the Notion "TBD Releases" view's shown properties.
const TBD_COLUMNS = [
  STATUS,
  RELEASE_DATE,
  col("assets_due_date", "Assets Due Date", "date"),
  ARTIST,
  TITLE,
  col("notes", "Notes"),
  col("product_versions", "Product Version", "tags"),
  col("tags", "Tags", "tags"),
  col("disco_listening_url", "DISCO Listening Link", "url"),
  col("artist_id", "Artist", "relation"),
  KIND,
  col("tracklist", "Tracklist"),
  col("ar_admin_clearance", "A&R Admin Clearance", "check")
];

// Mirrors the Notion "Chartmetric" view's shown properties.
const CHARTMETRIC_COLUMNS = [
  RELEASE_DATE,
  ARTIST,
  TITLE,
  col("product_versions", "Product Version", "tags"),
  col("tags", "Tags", "tags"),
  col("disco_listening_url", "DISCO Listening Link", "url"),
  col("disco_download_url", "DISCO Download Link", "url"),
  col("catalog_number", "Catalog #"),
  col("artist_id", "Artist", "relation"),
  col("chartmetric_url", "Chartmetric URL", "url"),
  col("spotify_url", "Spotify", "url"),
  col("apple_url", "Apple", "url"),
  col("soundcloud_url", "Soundcloud", "url"),
  col("youtube_url", "YouTube", "url"),
  col("deezer_url", "Deezer", "url"),
  col("tiktok_url", "TikTok", "url"),
  col("amazon_url", "Amazon", "url"),
  col("pandora_url", "Pandora", "url"),
  col("shazam_url", "Shazam", "url"),
  col("musixmatch", "Musixmatch", "check")
];

// Mirrors the Notion "Publishing" view's shown properties.
const PUBLISHING_VIEW_COLUMNS = [
  col("date_added", "Date Added", "date"),
  RELEASE_DATE,
  ARTIST,
  TITLE,
  col("release_version", "Release Version"),
  col("alts_stems", "Alts/Stems", "tags"),
  col("label_name", "Label Name"),
  col("creation_date", "Creation Date", "date"),
  col("audio_files_url", "Audio File(s) Link", "url"),
  col("ah_writers_splits", "AH Writer(s) & Splits"),
  col("ah_writers_pub_info", "AH Writer(s) Pub Info"),
  col("tp_writers_splits", "TP Writer(s) & Splits"),
  col("tp_writers_pub_info", "TP Writer(s) Pub Info"),
  col("deal_types", "Deal Type", "tags"),
  col("isrc", "ISRC"),
  col("iswc", "ISWC"),
  col("contains_sample", "Contains Sample"),
  col("sample_writers", "Sample Title & Writers"),
  KIND,
  col("curve", "Curve", "check"),
  col("curve_date", "Curve Date Submitted", "date"),
  col("disco", "DISCO", "check"),
  col("disco_date", "DISCO Date Submitted", "date"),
  col("mlc", "MLC", "check"),
  col("mlc_date", "MLC Date Submitted", "date"),
  col("musicmark", "Musicmark", "check"),
  col("musicmark_date", "Musicmark Date Submitted", "date"),
  col("cmrra", "CMRRA", "check"),
  col("cmrra_date", "CMRRA Date Submitted", "date"),
  col("prs", "PRS", "check"),
  col("prs_date", "PRS Date Submitted", "date"),
  col("kobalt", "Kobalt", "check"),
  col("kobalt_date", "Kobalt Date Submitted", "date"),
  col("spirit", "Spirit", "check"),
  col("spirit_date", "Spirit Date Submitted", "date"),
  col("spotify_pub", "Spotify (Pub)", "check"),
  col("spotify_pub_date", "Spotify Date Submitted", "date"),
  col("music_reports", "Music Reports", "check"),
  col("music_reports_date", "Music Reports Submitted", "date"),
  col("music_admin", "Music Admin", "check"),
  col("music_admin_date", "Music Admin Submitted", "date"),
  col("notes", "Notes")
];

const AUDIO_COLUMNS = [
  TITLE,
  ARTIST,
  col("release_type", "Type"),
  col("label_name", "Label"),
  RELEASE_DATE,
  STATUS,
  col("product_versions", "Product Version", "tags"),
  col("distribution", "Distribution", "tags"),
  col("explicit", "Explicit"),
  col("main_genre", "Genre")
];

const VIDEO_COLUMNS = [
  TITLE,
  ARTIST,
  col("product_versions", "Applies To", "tags"),
  RELEASE_DATE,
  STATUS,
  col("video_dsps", "Video DSPs", "tags"),
  col("video_url", "Video Link", "url"),
  col("label_name", "Label")
];

const PUBLISHING_SUBMISSION_COLUMNS = [
  TITLE,
  ARTIST,
  col("ah_writers_splits", "AH Writer(s) & Splits"),
  col("tp_writers_splits", "TP Writer(s) & Splits"),
  col("deal_types", "Deal Type", "tags"),
  RELEASE_DATE,
  STATUS
];

const ASSET_CHECKLIST_COLUMNS = [
  TITLE,
  ARTIST,
  RELEASE_DATE,
  STATUS,
  col("has_cover_art", "Cover Art", "check"),
  col("has_lyrics", "Lyrics", "check"),
  col("has_master_audio", "Audio", "check"),
  col("has_dolby_atmos", "Dolby Atmos", "check"),
  col("has_motion_art", "Motion Art", "check"),
  col("has_video_file", "Video", "check")
];

// "Entire Database": every field on the release schedule. Also the
// canonical property catalog for user-defined saved views (lib/admin-properties.js).
export const ENTIRE_DB_COLUMNS = [
  TITLE,
  ARTIST,
  STATUS,
  RELEASE_DATE,
  KIND,
  col("release_type", "Type of Release (Audio)"),
  col("video_type", "Type of Release (Video)"),
  col("publishing_tag", "Publishing Tag"),
  col("label_name", "Label Name"),
  col("p_line", "P-Line"),
  col("featured_artists", "Featured Artist(s)"),
  col("release_version", "Release Version"),
  col("product_versions", "Product Version", "tags"),
  col("tags", "Tags", "tags"),
  col("deal_types", "Deal Type", "tags"),
  col("distribution", "Distribution", "tags"),
  col("distributor", "Distributor"),
  col("explicit", "Explicit?"),
  col("waterfall", "Waterfall Release?"),
  col("main_genre", "Main Genre"),
  col("sub_genre", "Sub Genre"),
  col("secondary_genre", "Secondary Genre"),
  col("secondary_sub_genre", "Secondary Sub Genre"),
  col("tracklist", "Tracklist"),
  col("submitter_email", "Submitter's Email"),
  col("date_added", "Date Added", "date"),
  col("creation_date", "Creation Date", "date"),
  col("pre_order_date", "Pre-Order Date", "date"),
  col("recording_date", "Recording Date", "date"),
  col("socials_release_date", "Social's Release Date", "date"),
  col("assets_due_date", "Assets Due Date", "date"),
  col("premiere_date", "Premiere Page Release Date", "date"),
  col("premiere_time", "Premiere Page Release Time"),
  col("release_time", "Time"),
  col("missing_assets", "Missing Assets"),
  col("ar_admin_clearance", "A&R Admin Clearance", "check"),
  col("has_master_audio", "Master Audio File ✓", "check"),
  col("has_cover_art", "Cover Art ✓", "check"),
  col("has_lyrics", "Lyrics ✓", "check"),
  col("has_dolby_atmos", "Dolby Atmos Mix(s) ✓", "check"),
  col("has_motion_art", "Apple Motion Art ✓", "check"),
  col("has_video_file", "Music Video File ✓", "check"),
  col("has_thumbnail", "Thumbnail ✓", "check"),
  col("has_video_description", "Video Description ✓", "check"),
  col("has_keywords", "Keywords ✓", "check"),
  col("has_label_copy", "Product Label Copy ✓", "check"),
  col("audio_files_url", "Audio File(s) Link", "url"),
  col("dolby_atmos_url", "Dolby Atmos Mix(s)", "url"),
  col("motion_art_url", "Apple Motion Art", "url"),
  col("video_url", "Video Link", "url"),
  col("video_dsps", "Video DSPs", "tags"),
  col("video_18_plus", "Is this video 18+?"),
  col("video_description", "Video Description"),
  col("keywords", "Keywords"),
  col("disco_listening_url", "DISCO Listening Link", "url"),
  col("disco_download_url", "DISCO Download Link", "url"),
  col("embed_code", "Embed Code"),
  col("upc", "UPC"),
  col("catalog_number", "Catalog #"),
  col("isrc", "ISRC"),
  col("iswc", "ISWC"),
  col("chartmetric_url", "Chartmetric URL", "url"),
  col("spotify_url", "Spotify", "url"),
  col("apple_url", "Apple", "url"),
  col("soundcloud_url", "Soundcloud", "url"),
  col("youtube_url", "YouTube", "url"),
  col("deezer_url", "Deezer", "url"),
  col("tiktok_url", "TikTok", "url"),
  col("amazon_url", "Amazon", "url"),
  col("pandora_url", "Pandora", "url"),
  col("shazam_url", "Shazam", "url"),
  col("foundee_url", "Found.ee"),
  col("musixmatch", "Musixmatch", "check"),
  col("writers_splits", "Writer(s)/Splits"),
  col("publisher_information", "Publisher Information"),
  col("other_credits", "Producers/Other Credits"),
  col("ah_writers_splits", "AH Writer(s) & Splits"),
  col("ah_writers_pub_info", "AH Writer(s) Pub Info"),
  col("tp_writers_splits", "TP Writer(s) & Splits"),
  col("tp_writers_pub_info", "TP Writer(s) Pub Info"),
  col("alts_stems", "Alts/Stems", "tags"),
  col("contains_sample", "Contains Sample"),
  col("sample_writers", "Sample Title & Writers"),
  col("curve", "Curve", "check"),
  col("curve_date", "Curve Date Submitted", "date"),
  col("disco", "DISCO", "check"),
  col("disco_date", "DISCO Date Submitted", "date"),
  col("mlc", "MLC", "check"),
  col("mlc_date", "MLC Date Submitted", "date"),
  col("musicmark", "Musicmark", "check"),
  col("musicmark_date", "Musicmark Date Submitted", "date"),
  col("cmrra", "CMRRA", "check"),
  col("cmrra_date", "CMRRA Date Submitted", "date"),
  col("prs", "PRS", "check"),
  col("prs_date", "PRS Date Submitted", "date"),
  col("kobalt", "Kobalt", "check"),
  col("kobalt_date", "Kobalt Date Submitted", "date"),
  col("spirit", "Spirit", "check"),
  col("spirit_date", "Spirit Date Submitted", "date"),
  col("spotify_pub", "Spotify (Pub)", "check"),
  col("spotify_pub_date", "Spotify Date Submitted", "date"),
  col("music_reports", "Music Reports", "check"),
  col("music_reports_date", "Music Reports Submitted", "date"),
  col("music_admin", "Music Admin", "check"),
  col("music_admin_date", "Music Admin Submitted", "date"),
  col("merlin_transfer_reversion_date", "Merlin Transfer Reversion Date", "date"),
  col("pre_merlin_reversion_date", "Pre-Merlin Reversion Date", "date"),
  col("yes_yes_yes", "Yes Yes Yes", "check"),
  col("artist_id", "Artist", "relation"),
  col("notes", "Notes"),
  col("created_at", "Created", "date"),
  col("updated_at", "Last Edited", "date")
];

export const ADMIN_VIEWS = {
  upcoming: {
    label: "Upcoming Releases",
    filters: [
      { col: "release_date", op: "gt", value: todayInAdminTimezone },
      { col: "status", op: "in", value: ACTIVE_STATUSES }
    ],
    columns: UPCOMING_COLUMNS,
    sort: { col: "release_date", dir: "asc" }
  },
  audio: {
    label: "Audio Releases",
    filters: [{ col: "kind", op: "eq", value: "audio" }],
    columns: AUDIO_COLUMNS,
    sort: { col: "release_date", dir: "desc" }
  },
  video: {
    label: "Video Release Submission",
    filters: [{ col: "kind", op: "eq", value: "video" }],
    columns: VIDEO_COLUMNS,
    sort: { col: "release_date", dir: "desc" }
  },
  publishing_submissions: {
    label: "Publishing Submission",
    filters: [{ col: "kind", op: "eq", value: "publishing" }],
    columns: PUBLISHING_SUBMISSION_COLUMNS,
    sort: { col: "release_date", dir: "desc" }
  },
  tbd: {
    label: "TBD Releases",
    filters: [{ col: "release_date", op: "is", value: null }],
    columns: TBD_COLUMNS,
    sort: { col: "title", dir: "asc" }
  },
  all: {
    label: "All Releases",
    filters: [
      { col: "status", op: "neq", value: "Not started" },
      { col: "release_date", op: "lte", value: todayInAdminTimezone }
    ],
    columns: BASE_COLUMNS,
    sort: { col: "release_date", dir: "desc" }
  },
  chartmetric: {
    label: "Chartmetric",
    filters: [
      { col: "status", op: "eq", value: "Delivered" },
      { col: "release_date", op: "lte", value: todayInAdminTimezone },
      { col: "product_versions", op: "overlaps", value: ["All DSPs (Main)", "Clean Version"] },
      { col: "tags", op: "overlaps", value: ["Label", "Distribution Only"] }
    ],
    columns: CHARTMETRIC_COLUMNS,
    sort: { col: "release_date", dir: "desc" }
  },
  management: {
    label: "Management",
    filters: [
      { col: "tags", op: "contains", value: ["Management"] },
      { col: "status", op: "not.in", value: TAKEN_DOWN_STATUSES }
    ],
    columns: BASE_COLUMNS,
    sort: { col: "release_date", dir: "desc" }
  },
  publishing: {
    label: "Publishing",
    filters: [{ col: "publishing_tag", op: "eq", value: "Publishing" }],
    columns: PUBLISHING_VIEW_COLUMNS,
    sort: { col: "release_date", dir: "desc" }
  },
  updates: {
    label: "Updates",
    filters: [
      { col: "release_date", op: "gte", value: monthAgoInAdminTimezone },
      { col: "status", op: "in", value: ["Scheduled", "Delivered"] }
    ],
    columns: ASSET_CHECKLIST_COLUMNS,
    sort: { col: "release_date", dir: "asc" }
  },
  nmf: {
    label: "New Music Friday",
    // PROVISIONAL: mirrors the upcoming-Friday convention; confirm exact filters.
    filters: [
      { col: "release_date", op: "eq", value: nextFridayInAdminTimezone },
      { col: "status", op: "in", value: ACTIVE_STATUSES }
    ],
    columns: BASE_COLUMNS,
    sort: { col: "title", dir: "asc" }
  },
  entire: {
    label: "Entire Database",
    filters: [],
    columns: ENTIRE_DB_COLUMNS,
    sort: { col: "release_date", dir: "desc" }
  },
  // Offered once releases are edited in Beacon.
  removed: {
    label: "Removed",
    removed: true,
    filters: [],
    columns: [
      TITLE,
      ARTIST,
      col("product_versions", "Product Version", "tags"),
      RELEASE_DATE,
      STATUS,
      col("archived_at", "Removed", "date"),
      col("updated_by", "Removed By")
    ],
    sort: { col: "archived_at", dir: "desc" }
  },
  calendar: {
    label: "Calendar",
    hidden: true,
    filters: [{ col: "release_date", op: "not.is", value: null }],
    columns: BASE_COLUMNS,
    sort: { col: "release_date", dir: "asc" }
  }
};

export const DEFAULT_ADMIN_VIEW = "upcoming";

export function getAdminView(viewKey) {
  return ADMIN_VIEWS[viewKey] || ADMIN_VIEWS[DEFAULT_ADMIN_VIEW];
}
