import { MAIN_PRODUCT_VERSION } from "@/lib/placeholder-match";
import { numberTracks } from "@/lib/validation";

// Turns a submission into release schedule columns, and a release back into the
// public form's fields. The same rules as the Notion builders in lib/notion.js,
// which go when Notion does.

// Files uploaded here are kept as links to this portal, not something the
// submitter typed.
const UPLOADED_FILE = /\/api\/assets\/[0-9a-f-]{36}\/download$/;

function filesOf(row, kind) {
  return row?.notion_files?.[kind] || [];
}

function typedLink(files) {
  return files.find((file) => file.url && !UPLOADED_FILE.test(file.url))?.url || "";
}

// New files of one kind: the link in the form (when it's a new one) and the
// upload. Undefined leaves the release's own files alone.
function newFiles(row, kind, label, link, upload) {
  const isNewLink = link && link !== typedLink(filesOf(row, kind));

  if (!isNewLink && !upload) {
    return undefined;
  }

  return [link && { name: label, url: link }, upload].filter(Boolean);
}

// An asset's box is ticked when the form brings that asset. The team also ticks
// boxes by hand for files that arrive another way, so on a release that already
// exists it's only unticked when the asset itself is taken out of the form.
function setBox(columns, box, { has, had, isNew }) {
  if (has || had || isNew) {
    columns[box] = Boolean(has);
  }
}

function audioColumns(payload, { row, filling, isNew }) {
  const isAlbum = payload.releaseType === "album";
  const isWaterfall = !isAlbum && payload.waterfallRelease === "Yes";
  let columns = {
    display_artist: payload.mainArtists,
    explicit: payload.explicit,
    featured_artists: payload.featuredArtists,
    label_name: payload.labelName,
    main_genre: payload.mainGenre,
    motion_art_url: payload.appleMotionArtLink,
    audio_files_url: payload.audioFileLink,
    dolby_atmos_url: payload.dolbyAtmosLink,
    notes: payload.notes,
    other_credits: payload.producerCredits,
    p_line: payload.pLine,
    pre_order_date: payload.preorderDate,
    publisher_information: payload.publisherInformation,
    recording_date: payload.recordingDate,
    release_date: payload.releaseDate,
    release_type: isAlbum ? "Album / EP" : "Single",
    release_version: payload.releaseVersion,
    secondary_genre: payload.secondaryGenre,
    secondary_sub_genre: payload.secondarySubGenre,
    socials_release_date: payload.socialReleaseDate,
    sub_genre: payload.subGenre,
    title: payload.title,
    tracklist: isAlbum
      ? numberTracks(payload.tracklist || "")
      : isWaterfall
        ? numberTracks(payload.waterfallTracklist || "")
        : "",
    waterfall: isAlbum ? "" : payload.waterfallRelease,
    writers_splits: payload.writersSplits
  };

  if (filling) {
    // Whoever fills in a placeholder never saw what staff had put on it, so a
    // field they left blank isn't a request to empty it.
    columns = Object.fromEntries(Object.entries(columns).filter(([, value]) => value));

    // Their notes go below the team's, without the "need submission form" reminder.
    const teamNotes = (row.notes || "")
      .split("\n")
      .filter((line) => !/^\s*placeholder:/i.test(line))
      .join("\n")
      .trim();

    columns.notes = [teamNotes, payload.notes].filter(Boolean).join("\n\n");
  }

  const had = (column) => !filling && row?.[column];

  setBox(columns, "has_dolby_atmos", { has: payload.dolbyAtmosLink, had: had("dolby_atmos_url"), isNew });
  setBox(columns, "has_master_audio", { has: payload.audioFileLink, had: had("audio_files_url"), isNew });
  setBox(columns, "has_motion_art", { has: payload.appleMotionArtLink, had: had("motion_art_url"), isNew });

  // Product Version, Tags and Distribution are set by staff and read by Drop,
  // so edits keep whatever the release has. Undefined means "leave as is".
  if (!row?.product_versions?.length) {
    columns.product_versions = [MAIN_PRODUCT_VERSION];
  }

  if (payload.dealTags !== undefined) {
    columns.tags = payload.dealTags;
  }

  if (payload.distributor !== undefined) {
    columns.distribution = payload.distributor ? [payload.distributor] : [];
  }

  return columns;
}

function publishingColumns(payload, { row, isNew }) {
  const columns = {
    ah_writers_pub_info: payload.ahWritersPubInfo,
    ah_writers_splits: payload.ahWritersSplits,
    alts_stems: payload.altsStems || [],
    audio_files_url: payload.audioFileLink,
    contains_sample: payload.containsSample,
    creation_date: payload.creationDate,
    deal_types: payload.dealType || [],
    display_artist: payload.mainArtists,
    featured_artists: payload.featuredArtists,
    isrc: payload.isrc,
    label_name: payload.labelInfo,
    notes: payload.notes,
    publishing_tag: "Publishing",
    release_date: payload.releaseDate,
    release_version: payload.releaseVersion,
    sample_writers: payload.sampleTitleWriters,
    title: payload.title,
    tp_writers_pub_info: payload.tpWritersPubInfo,
    tp_writers_splits: payload.tpWritersSplits
  };

  setBox(columns, "has_master_audio", { has: payload.audioFileLink, had: row?.audio_files_url, isNew });

  return columns;
}

function videoColumns(payload, { row, isNew }) {
  const columns = {
    display_artist: payload.mainArtists,
    distributor: payload.distributor,
    featured_artists: payload.featuredArtists,
    keywords: payload.keywords,
    notes: payload.notes,
    premiere_date: payload.premiereDate,
    premiere_time: payload.premiereTime,
    product_versions: payload.productVersions || [],
    release_date: payload.releaseDate,
    release_time: payload.releaseTime,
    title: payload.title,
    video_18_plus: payload.adultContent,
    video_description: payload.videoDescription,
    video_dsps: payload.videoDsps || [],
    video_url: payload.videoLink
  };

  setBox(columns, "has_video_description", { has: payload.videoDescription, had: row?.video_description, isNew });
  setBox(columns, "has_keywords", { has: payload.keywords, had: row?.keywords, isNew });
  setBox(columns, "has_video_file", { has: payload.videoLink, had: row?.video_url, isNew });

  return columns;
}

const BUILDERS = { audio: audioColumns, publishing: publishingColumns, video: videoColumns };
const FIRST_STATUS = { audio: "Not started", publishing: "External", video: "Not started" };

// `row` is the release being edited or, with `filling`, the placeholder being
// filled in. `uploads` holds a { name, url } per kind of file. Returns what
// beacon_create_release() and beacon_update_release() take.
export function submissionColumns(kind, payload, { row = null, filling = false, uploads = {}, email }) {
  const isNew = !row;
  const columns = BUILDERS[kind](payload, { row, filling, isNew });
  const files =
    kind === "video"
      ? { thumbnail: newFiles(row, "thumbnail", "", "", uploads.thumbnail) }
      : {
          cover_art: newFiles(row, "cover_art", "Cover Art URL", payload.coverArtUrl, uploads.cover_art),
          lyrics: newFiles(row, "lyrics", "Lyrics URL", payload.lyricsUrl, uploads.lyrics)
        };

  for (const [fileKind, list] of Object.entries(files)) {
    setBox(columns, `has_${fileKind}`, { has: list || filesOf(row, fileKind).length, isNew });
  }

  columns.submitter_email = email;

  // Edits must not overwrite the team's progress. A filled-in placeholder keeps
  // its status (usually Scheduled, which already made its Drive folder).
  if (isNew) {
    columns.status = FIRST_STATUS[kind];
  }

  return {
    ...Object.fromEntries(Object.entries(columns).map(([column, value]) => [column, value ?? null])),
    files: Object.fromEntries(Object.entries(files).filter(([, list]) => list))
  };
}

// What the submitter used to make this release. Some releases from Notion are
// marked audio although only the video or publishing form's fields are filled.
export function submissionKind(row) {
  if (row.kind !== "audio" || row.release_type) {
    return row.kind;
  }

  if (row.publishing_tag) {
    return "publishing";
  }

  return row.video_type || row.video_url ? "video" : "audio";
}

function withoutTrackNumbers(value) {
  return (value || "")
    .split("\n")
    .map((line) => line.replace(/^\s*\d+\.\s*/, ""))
    .join("\n")
    .trim();
}

function audioFormValues(row, releaseType) {
  const tracklist = withoutTrackNumbers(row.tracklist);
  const isSingle = releaseType === "single";

  return {
    title: row.title,
    labelName: row.label_name || "",
    mainArtists: row.display_artist || "",
    pLine: row.p_line || "",
    featuredArtists: row.featured_artists || "",
    releaseVersion: row.release_version || "",
    tracklist: isSingle ? "" : tracklist,
    explicit: row.explicit || "Non-Explicit",
    dealTags: row.tags,
    distributor: row.distribution[0] || "",
    mainGenre: row.main_genre || "",
    subGenre: row.sub_genre || "",
    secondaryGenre: row.secondary_genre || "",
    secondarySubGenre: row.secondary_sub_genre || "",
    releaseDate: row.release_date || "",
    preorderDate: row.pre_order_date || "",
    recordingDate: row.recording_date || "",
    socialReleaseDate: row.socials_release_date || "",
    audioFileLink: row.audio_files_url || "",
    lyricsUrl: typedLink(filesOf(row, "lyrics")),
    coverArtUrl: typedLink(filesOf(row, "cover_art")),
    dolbyAtmosLink: row.dolby_atmos_url || "",
    appleMotionArtLink: row.motion_art_url || "",
    waterfallRelease: isSingle ? row.waterfall || "" : "",
    waterfallTracklist: isSingle ? tracklist : "",
    writersSplits: row.writers_splits || "",
    publisherInformation: row.publisher_information || "",
    producerCredits: row.other_credits || "",
    notes: row.notes || ""
  };
}

function publishingFormValues(row) {
  return {
    title: row.title,
    releaseVersion: row.release_version || "",
    mainArtists: row.display_artist || "",
    featuredArtists: row.featured_artists || "",
    labelInfo: row.label_name || "",
    altsStems: row.alts_stems,
    releaseDate: row.release_date || "",
    creationDate: row.creation_date || "",
    audioFileLink: row.audio_files_url || "",
    lyricsUrl: typedLink(filesOf(row, "lyrics")),
    coverArtUrl: typedLink(filesOf(row, "cover_art")),
    ahWritersSplits: row.ah_writers_splits || "",
    tpWritersSplits: row.tp_writers_splits || "",
    ahWritersPubInfo: row.ah_writers_pub_info || "",
    tpWritersPubInfo: row.tp_writers_pub_info || "",
    dealType: row.deal_types,
    isrc: row.isrc || "",
    containsSample: row.contains_sample || "",
    sampleTitleWriters: row.sample_writers || "",
    notes: row.notes || ""
  };
}

function videoFormValues(row) {
  return {
    title: row.title,
    typeOfRelease: row.video_type || "",
    mainArtists: row.display_artist || "",
    featuredArtists: row.featured_artists || "",
    productVersions: row.product_versions,
    distributor: row.distributor || "",
    videoLink: row.video_url || "",
    videoDsps: row.video_dsps,
    releaseDate: row.release_date || "",
    releaseTime: row.release_time || "",
    premiereDate: row.premiere_date || "",
    premiereTime: row.premiere_time || "",
    adultContent: row.video_18_plus || "",
    videoDescription: row.video_description || "",
    keywords: row.keywords || "",
    notes: row.notes || ""
  };
}

// A release as the public form shows it to its submitter. `kind` reads it with
// that form's fields, whatever it's marked as.
export function toSubmission(row, kind = submissionKind(row)) {
  const releaseType = kind === "audio" && !/single/i.test(row.release_type || "") ? "album" : "single";
  const has = (fileKind) => filesOf(row, fileKind).length > 0;

  return {
    pageId: row.id,
    kind: kind === "audio" ? "release" : kind,
    releaseType,
    status: row.status || "",
    formValues:
      kind === "publishing"
        ? publishingFormValues(row)
        : kind === "video"
          ? videoFormValues(row)
          : audioFormValues(row, releaseType),
    existingAssets:
      kind === "video" ? { thumbnail: has("thumbnail") } : { lyrics: has("lyrics"), coverArt: has("cover_art") },
    updatedAt: row.updated_at,
    createdAt: row.created_at
  };
}

// Written only by the publishing form. ISRC is excluded: staff add it to
// audio releases too, and Drop reads it there.
const PUBLISHING_FORM_COLUMNS = [
  "ah_writers_splits",
  "tp_writers_splits",
  "ah_writers_pub_info",
  "tp_writers_pub_info",
  "alts_stems",
  "deal_types",
  "contains_sample",
  "sample_writers",
  "creation_date"
];

// A release as lib/placeholder-match.js looks at it.
export function toPlaceholderCandidate(row) {
  const kind = submissionKind(row);

  return {
    id: row.id,
    archived: false,
    kind: kind === "audio" ? "release" : kind,
    title: row.title,
    releaseVersion: row.release_version || "",
    artist: row.display_artist || "",
    releaseDate: row.release_date || "",
    releaseType: !row.release_type ? "" : /single/i.test(row.release_type) ? "single" : "album",
    productVersions: row.product_versions,
    submitterEmail: row.submitter_email || "",
    sparse: !row.tracklist && !row.audio_files_url && !row.main_genre,
    publishingData: PUBLISHING_FORM_COLUMNS.some((column) =>
      Array.isArray(row[column]) ? row[column].length : row[column]
    ),
    createdTime: row.created_at
  };
}
