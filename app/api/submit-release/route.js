import { NextResponse } from "next/server";
import { readSessionToken, SESSION_COOKIE_NAME } from "@/lib/session";
import { publishingPayloadSchema, releasePayloadSchema, videoPayloadSchema } from "@/lib/validation";
import {
  diffPublishingValues,
  diffReleaseValues,
  diffVideoValues,
  FORM_KIND_LABELS,
  getMissingFields,
  getMissingFieldsForMatch
} from "@/lib/release-fields";
import { sendSubmissionNotificationEmail } from "@/lib/email";
import {
  ASSET_KINDS,
  attachAssetsToPage,
  buildStoragePath,
  downloadAsset,
  NOTION_ATTACH_MAX_BYTES,
  recordAsset,
  uploadBufferToStorage
} from "@/lib/storage";
import { getSubmissionStore } from "@/lib/submissions";
import { INTERNAL_EMAIL_DOMAIN, normalizeDistributor } from "@/lib/release-config";

export const runtime = "nodejs";
// Mirroring an attachment pulls it from Storage and pushes it to Notion inside
// this request, which can outlast the default limit for files near 18 MB.
export const maxDuration = 60;

// Where each mirrored kind lands: as a real Notion attachment via filePayload,
// or as a permalink in its URL field when it is too large or the copy fails.
const ATTACH_SLOTS = {
  lyrics: { fileKey: "lyricsFile", urlField: "lyricsUrl" },
  cover_art: { fileKey: "coverArtFile", urlField: "coverArtUrl" },
  thumbnail: { fileKey: "thumbnailFile", urlField: null }
};

// The publishing and video forms send their files along with the form itself.
const FORM_FILES = { lyrics: "lyricsFile", cover_art: "coverArtFile", thumbnail: "thumbnailFile" };

function isInternalEmail(email) {
  return String(email || "").trim().toLowerCase().endsWith(INTERNAL_EMAIL_DOMAIN);
}

export async function POST(request) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await readSessionToken(token);

  if (!session?.authorized) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const payloadText = formData.get("payload");

    if (typeof payloadText !== "string") {
      return NextResponse.json({ error: "Missing payload." }, { status: 400 });
    }

    const rawPayload = JSON.parse(payloadText);
    const formKind = ["publishing", "video"].includes(rawPayload.formKind) ? rawPayload.formKind : "release";

    if (formKind === "publishing" && !isInternalEmail(session.email)) {
      return NextResponse.json(
        { error: "Publishing submissions are limited to Artist House team members." },
        { status: 403 }
      );
    }

    const lyricsFile = formData.get("lyricsFile");
    const coverArtFile = formData.get("coverArtFile");
    const thumbnailFile = formData.get("thumbnailFile");

    const filePayload = {
      lyricsFile: lyricsFile instanceof File ? lyricsFile : null,
      coverArtFile: coverArtFile instanceof File ? coverArtFile : null,
      thumbnailFile: thumbnailFile instanceof File ? thumbnailFile : null
    };

    // Files were uploaded straight to Supabase Storage by the browser; the
    // payload only carries their references. Record them first so each gets an
    // id, then hand Notion a durable permalink instead of an expiring URL.
    const uploadedAssets = Array.isArray(rawPayload.assets) ? rawPayload.assets : [];
    const submissionId = rawPayload.submissionId || crypto.randomUUID();
    const assetLinks = {};
    const store = await getSubmissionStore();
    const permalinkOf = (asset) => `${request.nextUrl.origin}/api/assets/${asset.asset_id}/download`;
    // Where files aren't attached to a page: { name, url } per kind.
    const uploads = {};

    for (const asset of uploadedAssets) {
      if (!ASSET_KINDS[asset?.kind] || !asset?.storagePath) {
        continue;
      }

      const recorded = await recordAsset({
        submissionId,
        kind: asset.kind,
        storagePath: asset.storagePath,
        fileName: asset.fileName || "file",
        mimeType: asset.mimeType,
        sizeBytes: asset.sizeBytes,
        uploadedBy: session.email || ""
      });

      const permalink = permalinkOf(recorded);
      const { notionUrlField, notionAttach } = ASSET_KINDS[asset.kind];

      if (notionUrlField) {
        assetLinks[notionUrlField] = permalink;
        continue;
      }

      if (!store.attachesFiles) {
        uploads[asset.kind] = { name: recorded.file_name, url: permalink };
        continue;
      }

      const slot = notionAttach ? ATTACH_SLOTS[asset.kind] : null;

      if (!slot) {
        continue;
      }

      if (Number(asset.sizeBytes) <= NOTION_ATTACH_MAX_BYTES) {
        try {
          const blob = await downloadAsset(asset.storagePath);
          filePayload[slot.fileKey] = new File([blob], asset.fileName || "file", {
            type: asset.mimeType || blob.type || "application/octet-stream"
          });
          continue;
        } catch (error) {
          console.error("Could not mirror asset into Notion, linking instead", recorded.asset_id, error);
        }
      }

      if (slot.urlField) {
        assetLinks[slot.urlField] = permalink;
      }
    }

    Object.assign(rawPayload, assetLinks);

    let normalizedPayload;

    if (formKind === "publishing") {
      normalizedPayload = publishingPayloadSchema.parse(rawPayload);
    } else if (formKind === "video") {
      normalizedPayload = videoPayloadSchema.parse(rawPayload);
    } else {
      normalizedPayload = releasePayloadSchema.parse(rawPayload);
    }

    const kind = formKind === "release" ? "audio" : formKind;
    const isUpdate = Boolean(normalizedPayload.pageId);
    let placeholderId = "";

    // A new release that the team already scheduled fills in that page rather
    // than creating a duplicate. Lookup failures fall back to a new one.
    if (formKind === "release" && !isUpdate) {
      try {
        const match = await store.findPlaceholder(normalizedPayload, session.email);
        placeholderId = match?.candidate.id || "";

        if (match) {
          console.log(`Filling scheduled placeholder ${placeholderId} (matched by ${match.reason})`);
        }
      } catch (error) {
        console.error("Placeholder lookup failed; creating a new release instead", error);
      }
    }

    const targetPageId = isUpdate ? normalizedPayload.pageId : placeholderId;
    const previousSubmission = targetPageId ? await store.get(targetPageId, kind) : null;
    const previousValues = previousSubmission?.formValues || {};
    const previousAssets = previousSubmission?.existingAssets || {};

    // The public form is the distribution intake, so brand-new releases default
    // to Distribution Only via FUGA. Existing pages (edits and filled-in
    // placeholders tagged Label / Management) keep the values staff set.
    if (formKind === "release") {
      normalizedPayload.dealTags = previousValues.dealTags?.length ? undefined : ["Distribution Only"];
      normalizedPayload.distributor = previousValues.distributor ? undefined : normalizeDistributor("Fuga");
    }

    if (!store.attachesFiles) {
      for (const [fileKind, field] of Object.entries(FORM_FILES)) {
        const file = filePayload[field];

        if (file?.size) {
          const storagePath = buildStoragePath(submissionId, fileKind, file.name);

          await uploadBufferToStorage(storagePath, await file.arrayBuffer(), file.type);

          const recorded = await recordAsset({
            submissionId,
            kind: fileKind,
            storagePath,
            fileName: file.name,
            mimeType: file.type,
            sizeBytes: file.size,
            uploadedBy: session.email || ""
          });

          uploads[fileKind] = { name: file.name, url: permalinkOf(recorded) };
        }
      }
    }

    const releaseId = await store.save({
      kind,
      id: isUpdate ? targetPageId : "",
      placeholderId,
      payload: normalizedPayload,
      files: filePayload,
      uploads,
      session
    });

    if (uploadedAssets.length || Object.keys(uploads).length) {
      try {
        await attachAssetsToPage(submissionId, releaseId);
      } catch (error) {
        console.error("Could not link assets to release", releaseId, error);
      }
    }

    try {
      let changes =
        formKind === "publishing"
          ? diffPublishingValues(previousValues, normalizedPayload)
          : formKind === "video"
            ? diffVideoValues(previousValues, normalizedPayload)
            : diffReleaseValues(previousValues, normalizedPayload);

      // A placeholder keeps what the team had wherever the form was left blank,
      // and its notes are added to, not replaced.
      if (placeholderId) {
        changes = changes
          .filter((change) => change.after)
          .map((change) => (change.label === "Notes" ? { ...change, before: "" } : change));
      }

      const added = {
        lyrics: filePayload.lyricsFile?.name || uploads.lyrics?.name,
        coverArt: filePayload.coverArtFile?.name || uploads.cover_art?.name,
        thumbnail: filePayload.thumbnailFile?.name || uploads.thumbnail?.name
      };
      const uploadedFiles = Object.values(added).filter(Boolean);

      const missingFields =
        formKind === "release"
          ? getMissingFields({
              releaseType: normalizedPayload.releaseType,
              formValues: normalizedPayload,
              existingAssets: {
                lyrics: Boolean(added.lyrics || previousAssets.lyrics),
                coverArt: Boolean(added.coverArt || previousAssets.coverArt)
              }
            })
          : getMissingFieldsForMatch({
              kind: formKind,
              formValues: normalizedPayload,
              existingAssets: {
                lyrics: Boolean(added.lyrics || previousAssets.lyrics),
                coverArt: Boolean(added.coverArt || previousAssets.coverArt),
                thumbnail: Boolean(added.thumbnail || previousAssets.thumbnail)
              }
            });

      if (!isUpdate || changes.length || uploadedFiles.length) {
        await sendSubmissionNotificationEmail({
          action: isUpdate ? "update" : placeholderId ? "enhance" : "create",
          submitterEmail: session.email || "",
          submitterName: session.name || "",
          title: normalizedPayload.title,
          releaseType: normalizedPayload.releaseType,
          kindLabel: FORM_KIND_LABELS[formKind] || "",
          changes,
          uploadedFiles,
          missingFields
        });
      }
    } catch (error) {
      console.error("Submission notification email failed:", error);
    }

    return NextResponse.json({
      ok: true,
      pageId: releaseId
    });
  } catch (error) {
    const message =
      error?.issues?.[0]?.message ||
      error?.message ||
      "Something went wrong while submitting the release.";

    return NextResponse.json({ error: message }, { status: 400 });
  }
}
