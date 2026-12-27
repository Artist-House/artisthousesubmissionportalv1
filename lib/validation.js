import { z } from "zod";

const nonEmpty = z.string().trim().min(1);
const optionalTrimmed = z.string().trim().optional().or(z.literal(""));

export const releasePayloadSchema = z
  .object({
    pageId: optionalTrimmed,
    releaseType: z.enum(["album", "single"]),
    title: nonEmpty,
    labelName: optionalTrimmed,
    mainArtists: nonEmpty,
    pLine: nonEmpty,
    featuredArtists: optionalTrimmed,
    releaseVersion: optionalTrimmed,
    tracklist: optionalTrimmed,
    explicit: z.enum(["Non-Explicit", "Explicit"]),
    dealTags: z.array(z.string()).optional().default([]),
    distributor: optionalTrimmed,
    mainGenre: nonEmpty,
    subGenre: optionalTrimmed,
    secondaryGenre: optionalTrimmed,
    secondarySubGenre: optionalTrimmed,
    releaseDate: nonEmpty,
    preorderDate: optionalTrimmed,
    recordingDate: optionalTrimmed,
    socialReleaseDate: optionalTrimmed,
    audioFileLink: optionalTrimmed,
    lyricsUrl: optionalTrimmed,
    coverArtUrl: optionalTrimmed,
    dolbyAtmosLink: optionalTrimmed,
    appleMotionArtLink: optionalTrimmed,
    waterfallRelease: z.string().trim(),
    waterfallTracklist: optionalTrimmed,
    writersSplits: optionalTrimmed,
    publisherInformation: optionalTrimmed,
    producerCredits: optionalTrimmed,
    notes: optionalTrimmed
  })
  .superRefine((data, ctx) => {
    if (data.releaseType === "album" && !data.tracklist?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["tracklist"],
        message: "Tracklist is required for Album / EP submissions."
      });
    }

    if (data.releaseType === "single" && data.waterfallRelease === "Yes" && !data.waterfallTracklist?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["waterfallTracklist"],
        message: "Please provide the waterfall track order."
      });
    }

    if (data.releaseType === "single" && !["Yes", "No"].includes(data.waterfallRelease)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["waterfallRelease"],
        message: "Please select whether this is a waterfall release."
      });
    }
  });

export const publishingPayloadSchema = z.object({
  pageId: optionalTrimmed,
  title: nonEmpty,
  releaseVersion: optionalTrimmed,
  mainArtists: nonEmpty,
  featuredArtists: optionalTrimmed,
  labelInfo: optionalTrimmed,
  altsStems: z.array(z.string()).optional().default([]),
  releaseDate: optionalTrimmed,
  creationDate: optionalTrimmed,
  audioFileLink: optionalTrimmed,
  lyricsUrl: optionalTrimmed,
  coverArtUrl: optionalTrimmed,
  ahWritersSplits: optionalTrimmed,
  tpWritersSplits: optionalTrimmed,
  ahWritersPubInfo: optionalTrimmed,
  tpWritersPubInfo: optionalTrimmed,
  dealType: z.array(z.string()).optional().default([]),
  isrc: optionalTrimmed,
  containsSample: optionalTrimmed,
  sampleTitleWriters: optionalTrimmed,
  notes: optionalTrimmed
});

export const videoPayloadSchema = z.object({
  pageId: optionalTrimmed,
  title: nonEmpty,
  mainArtists: nonEmpty,
  featuredArtists: optionalTrimmed,
  productVersions: z
    .array(z.string().trim().min(1))
    .min(1, "Please select what applies to this release."),
  distributor: optionalTrimmed,
  videoLink: optionalTrimmed,
  videoDsps: z.array(z.string()).optional().default([]),
  releaseDate: optionalTrimmed,
  releaseTime: optionalTrimmed,
  premiereDate: optionalTrimmed,
  premiereTime: optionalTrimmed,
  adultContent: optionalTrimmed,
  videoDescription: optionalTrimmed,
  keywords: optionalTrimmed,
  notes: optionalTrimmed
});

export const placeholderPayloadSchema = z.object({
  artist: nonEmpty,
  title: nonEmpty,
  releaseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Release date is required."),
  dealTags: z
    .array(z.enum(["Label", "Management", "Distribution Only"]))
    .min(1, "Choose Label, Management and/or Distribution Only."),
  releaseType: z.enum(["", "single", "album"]).optional().default("")
});

// --- Admin (internal portal) schemas -----------------------------------------
// Same shapes as the public payloads, but with required-field rules relaxed and
// the workflow fields (status / product version) editable.

const adminTitle = z.string().trim().min(1, "Enter a release title.");

const workflowFields = {
  status: optionalTrimmed,
  productVersion: optionalTrimmed
};

const adminAudioPayloadSchema = z.object({
  releaseType: z.enum(["album", "single"], { error: "Choose the type of release." }),
  title: adminTitle,
  labelName: optionalTrimmed,
  mainArtists: optionalTrimmed,
  pLine: optionalTrimmed,
  featuredArtists: optionalTrimmed,
  releaseVersion: optionalTrimmed,
  tracklist: optionalTrimmed,
  explicit: z.enum(["", "Non-Explicit", "Explicit", "Clean"]).optional().default("Non-Explicit"),
  dealTags: z.array(z.string()).optional().default([]),
  distributor: optionalTrimmed,
  mainGenre: optionalTrimmed,
  subGenre: optionalTrimmed,
  secondaryGenre: optionalTrimmed,
  secondarySubGenre: optionalTrimmed,
  releaseDate: optionalTrimmed,
  preorderDate: optionalTrimmed,
  recordingDate: optionalTrimmed,
  socialReleaseDate: optionalTrimmed,
  audioFileLink: optionalTrimmed,
  lyricsUrl: optionalTrimmed,
  coverArtUrl: optionalTrimmed,
  dolbyAtmosLink: optionalTrimmed,
  appleMotionArtLink: optionalTrimmed,
  waterfallRelease: optionalTrimmed,
  waterfallTracklist: optionalTrimmed,
  writersSplits: optionalTrimmed,
  publisherInformation: optionalTrimmed,
  producerCredits: optionalTrimmed,
  notes: optionalTrimmed,
  ...workflowFields
});

const adminVideoPayloadSchema = z.object({
  title: adminTitle,
  mainArtists: optionalTrimmed,
  featuredArtists: optionalTrimmed,
  productVersions: z.array(z.string()).optional().default([]),
  distributor: optionalTrimmed,
  videoLink: optionalTrimmed,
  videoDsps: z.array(z.string()).optional().default([]),
  releaseDate: optionalTrimmed,
  releaseTime: optionalTrimmed,
  premiereDate: optionalTrimmed,
  premiereTime: optionalTrimmed,
  adultContent: optionalTrimmed,
  videoDescription: optionalTrimmed,
  keywords: optionalTrimmed,
  notes: optionalTrimmed,
  ...workflowFields
});

const adminPublishingPayloadSchema = z.object({
  title: adminTitle,
  releaseVersion: optionalTrimmed,
  mainArtists: optionalTrimmed,
  featuredArtists: optionalTrimmed,
  labelInfo: optionalTrimmed,
  altsStems: z.array(z.string()).optional().default([]),
  releaseDate: optionalTrimmed,
  creationDate: optionalTrimmed,
  audioFileLink: optionalTrimmed,
  lyricsUrl: optionalTrimmed,
  coverArtUrl: optionalTrimmed,
  ahWritersSplits: optionalTrimmed,
  tpWritersSplits: optionalTrimmed,
  ahWritersPubInfo: optionalTrimmed,
  tpWritersPubInfo: optionalTrimmed,
  dealType: z.array(z.string()).optional().default([]),
  isrc: optionalTrimmed,
  containsSample: optionalTrimmed,
  sampleTitleWriters: optionalTrimmed,
  notes: optionalTrimmed,
  ...workflowFields
});

export const ADMIN_SCHEMAS = {
  audio: adminAudioPayloadSchema,
  video: adminVideoPayloadSchema,
  publishing: adminPublishingPayloadSchema
};

// An edit in the admin: only the fields that were changed, by the same rules.
export function parseAdminChanges(kind, changes) {
  const schema = ADMIN_SCHEMAS[kind];
  const keys = Object.keys(changes || {});
  const unknown = keys.find((key) => !Object.hasOwn(schema.shape, key));

  if (unknown) {
    throw new Error(`This type of submission has no "${unknown}" field.`);
  }

  const parsed = schema.pick(Object.fromEntries(keys.map((key) => [key, true]))).parse(changes);

  if ("status" in parsed && !parsed.status) {
    throw new Error("Choose a status.");
  }

  return parsed;
}

export function numberTracks(value) {
  return splitTrackLines(value)
    .map((line, index) => `${index + 1}. ${line}`)
    .join("\n");
}

export function splitTrackLines(value) {
  return value
    .split("\n")
    .map((line) => line.trimEnd())
    .filter((line) => line.trim().length > 0);
}
