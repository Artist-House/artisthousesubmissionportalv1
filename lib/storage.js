import "server-only";

import { createClient } from "@supabase/supabase-js";

// File storage for release assets. Files go straight from the browser to
// Supabase Storage using short-lived signed upload URLs, because Vercel caps
// serverless request bodies at 4.5 MB and masters/videos are far larger.
//
// The bucket is private: every read is served through a portal permalink that
// mints a fresh signed URL on demand, so links handed to Notion never rot the
// way Notion's own 1-hour S3 URLs do.
//
// The bucket and the release_assets table live in the shared Artist House
// database, not in this app's own one. SHARED_SUPABASE_KEY is a limited key: it
// can add and read files here, and add, read and link their records. It can't
// overwrite or delete, and it can't open anything else in that database.

export const ASSET_BUCKET = "release-assets";
const ASSET_TABLE = "release_assets";

// Kinds the portal understands. `notionAttach` marks the small assets that are
// also mirrored into Notion as real attachments; large media is linked instead.
export const ASSET_KINDS = {
  audio: { label: "Audio File(s)", notionAttach: false, notionUrlField: "audioFileLink" },
  video: { label: "Video File", notionAttach: false, notionUrlField: "videoLink" },
  dolby_atmos: { label: "Dolby Atmos Mix", notionAttach: false, notionUrlField: "dolbyAtmosLink" },
  motion_art: { label: "Apple Motion Art", notionAttach: false, notionUrlField: "appleMotionArtLink" },
  lyrics: { label: "Lyrics", notionAttach: true, notionUrlField: null },
  cover_art: { label: "Cover Art", notionAttach: true, notionUrlField: null },
  thumbnail: { label: "Thumbnail", notionAttach: true, notionUrlField: null }
};

// Above this, a file is never pushed through Notion's upload API even if its
// kind is normally attached; Notion gets a permalink instead.
export const NOTION_ATTACH_MAX_BYTES = 18 * 1024 * 1024;

function getConfig() {
  return {
    url: (process.env.SHARED_SUPABASE_URL || "").replace(/\/$/, ""),
    key: process.env.SHARED_SUPABASE_KEY || ""
  };
}

export function isStorageConfigured() {
  const { url, key } = getConfig();
  return Boolean(url && key);
}

function getClient() {
  const { url, key } = getConfig();

  if (!url || !key) {
    throw new Error("File storage is not configured.");
  }

  return createClient(url, key, { auth: { persistSession: false } });
}

// Runs a release_assets query and returns its rows, or throws with context.
async function assetQuery(action, build) {
  const { data, error } = await build(getClient().from(ASSET_TABLE));

  if (error) {
    throw Object.assign(new Error(`Could not ${action}: ${error.message}`), { code: error.code });
  }

  return data;
}

function sanitizeFileName(name) {
  return String(name || "file")
    .replace(/[^\w.\- ]+/g, "_")
    .replace(/\s+/g, "_")
    .slice(-120);
}

export function buildStoragePath(submissionId, kind, fileName) {
  return `${submissionId}/${kind}/${Date.now()}-${sanitizeFileName(fileName)}`;
}

export async function createSignedUpload(submissionId, kind, fileName) {
  const supabase = getClient();
  const path = buildStoragePath(submissionId, kind, fileName);
  const { data, error } = await supabase.storage.from(ASSET_BUCKET).createSignedUploadUrl(path);

  if (error) {
    throw new Error(`Could not create upload URL: ${error.message}`);
  }

  return { path, signedUrl: data.signedUrl, token: data.token };
}

export async function createSignedDownloadUrl(path, expiresIn = 3600) {
  const supabase = getClient();
  const { data, error } = await supabase.storage.from(ASSET_BUCKET).createSignedUrl(path, expiresIn);

  if (error) {
    throw new Error(`Could not sign download URL: ${error.message}`);
  }

  return data.signedUrl;
}

export async function downloadAsset(path) {
  const supabase = getClient();
  const { data, error } = await supabase.storage.from(ASSET_BUCKET).download(path);

  if (error) {
    throw new Error(`Could not download asset: ${error.message}`);
  }

  return data;
}

export async function uploadBufferToStorage(path, body, contentType) {
  const supabase = getClient();
  const { error } = await supabase.storage.from(ASSET_BUCKET).upload(path, body, {
    contentType: contentType || "application/octet-stream",
    upsert: false
  });

  if (error) {
    throw new Error(`Upload failed: ${error.message}`);
  }

  return path;
}

export async function recordAsset(asset) {
  const columns = "asset_id, storage_path, kind, file_name, size_bytes";
  const link = {
    notion_page_id: asset.notionPageId || null,
    notion_file_synced: Boolean(asset.notionFileSynced)
  };

  try {
    const [row] = await assetQuery("record the file", (table) =>
      table
        .insert({
          submission_id: asset.submissionId,
          kind: asset.kind,
          storage_path: asset.storagePath,
          file_name: asset.fileName,
          mime_type: asset.mimeType || null,
          size_bytes: asset.sizeBytes || null,
          uploaded_by: asset.uploadedBy || null,
          source: asset.source || "portal",
          ...link
        })
        .select(columns)
    );

    return row;
  } catch (error) {
    // 23505: this file is already recorded, so a repeated submission only
    // refreshes its link. (An upsert would need rights the limited key lacks.)
    if (error.code !== "23505") {
      throw error;
    }
  }

  const [row] = await assetQuery("update the file record", (table) =>
    table.update(link).eq("storage_path", asset.storagePath).select(columns)
  );

  return row;
}

export async function attachAssetsToPage(submissionId, notionPageId) {
  const rows = await assetQuery("link the files to the release", (table) =>
    table
      .update({ notion_page_id: notionPageId })
      .eq("submission_id", submissionId)
      .or(`notion_page_id.is.null,notion_page_id.neq.${notionPageId}`)
      .select("asset_id")
  );

  return rows.length;
}

// Storage paths carry a timestamp, so re-running the backfill would otherwise
// copy the same Notion file again under a new name.
export async function isAlreadyBackfilled(notionPageId, kind, fileName) {
  const rows = await assetQuery("check for an earlier copy", (table) =>
    table
      .select("asset_id")
      .eq("notion_page_id", notionPageId)
      .eq("kind", kind)
      .eq("file_name", fileName)
      .eq("source", "notion_backfill")
      .limit(1)
  );

  return rows.length > 0;
}

export async function getAssetById(assetId) {
  const rows = await assetQuery("find the file", (table) => table.select("*").eq("asset_id", assetId));

  return rows[0] || null;
}

export async function listAssetsForPage(notionPageId) {
  return assetQuery("list the release's files", (table) =>
    table
      .select("asset_id, kind, file_name, mime_type, size_bytes, created_at, storage_path")
      .eq("notion_page_id", notionPageId)
      .order("created_at", { ascending: false })
  );
}

export async function getAssetStats() {
  const pageSize = 1000;
  const totals = new Map();

  for (let from = 0; ; from += pageSize) {
    const rows = await assetQuery("count the files", (table) =>
      table.select("kind, source, size_bytes").order("asset_id").range(from, from + pageSize - 1)
    );

    for (const { kind, source, size_bytes: size } of rows) {
      const key = `${kind}|${source}`;
      const total = totals.get(key) || { kind, source, files: 0, bytes: 0 };
      total.files += 1;
      total.bytes += Number(size) || 0;
      totals.set(key, total);
    }

    if (rows.length < pageSize) {
      break;
    }
  }

  return [...totals.keys()].sort().map((key) => {
    const { bytes, ...total } = totals.get(key);
    return { ...total, total_size: `${(bytes / 1024 ** 2).toFixed(1)} MB` };
  });
}
