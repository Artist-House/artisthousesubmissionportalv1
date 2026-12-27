import { NextResponse } from "next/server";
import {
  createPublishingSubmission,
  createReleaseSubmission,
  createVideoSubmission,
  enhanceReleasePlaceholder,
  findPlaceholderForSubmission,
  getReleaseSubmissionById,
  updatePublishingSubmission,
  updateReleaseSubmission,
  updateVideoSubmission
} from "@/lib/notion";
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
import { saveToSchedule } from "@/lib/release-schedule";
import {
  ASSET_KINDS,
  attachAssetsToPage,
  downloadAsset,
  NOTION_ATTACH_MAX_BYTES,
  recordAsset
} from "@/lib/storage";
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
    const assetLinks = {};

    for (const asset of uploadedAssets) {
      if (!ASSET_KINDS[asset?.kind] || !asset?.storagePath) {
        continue;
      }

      const recorded = await recordAsset({
        submissionId: rawPayload.submissionId,
        kind: asset.kind,
        storagePath: asset.storagePath,
        fileName: asset.fileName || "file",
        mimeType: asset.mimeType,
        sizeBytes: asset.sizeBytes,
        uploadedBy: session.email || ""
      });

      const permalink = `${request.nextUrl.origin}/api/assets/${recorded.asset_id}/download`;
      const { notionUrlField, notionAttach } = ASSET_KINDS[asset.kind];

      if (notionUrlField) {
        assetLinks[notionUrlField] = permalink;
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

    const isUpdate = Boolean(normalizedPayload.pageId);
    let placeholderId = "";

    // A new release that the team already scheduled fills in that page rather
    // than creating a duplicate. Lookup failures fall back to creating a page.
    if (formKind === "release" && !isUpdate) {
      try {
        const match = await findPlaceholderForSubmission(normalizedPayload, session.email);
        placeholderId = match?.candidate.id || "";

        if (match) {
          console.log(`Filling scheduled placeholder ${placeholderId} (matched by ${match.reason})`);
        }
      } catch (error) {
        console.error("Placeholder lookup failed; creating a new release instead", error);
      }
    }

    const targetPageId = isUpdate ? normalizedPayload.pageId : placeholderId;
    const previousSubmission = targetPageId
      ? (await getReleaseSubmissionById(targetPageId, { asRelease: formKind === "release" })).mapped
      : null;
    const previousValues = previousSubmission?.formValues || {};
    const previousAssets = previousSubmission?.existingAssets || {};

    // The public form is the distribution intake, so brand-new releases default
    // to Distribution Only via FUGA. Existing pages (edits and filled-in
    // placeholders tagged Label / Management) keep the values staff set.
    if (formKind === "release") {
      normalizedPayload.dealTags = previousValues.dealTags?.length ? undefined : ["Distribution Only"];
      normalizedPayload.distributor = previousValues.distributor ? undefined : normalizeDistributor("Fuga");
    }

    let createdPage;

    if (formKind === "publishing") {
      createdPage = isUpdate
        ? await updatePublishingSubmission(normalizedPayload.pageId, normalizedPayload, filePayload, session)
        : await createPublishingSubmission(normalizedPayload, filePayload, session);
    } else if (formKind === "video") {
      createdPage = isUpdate
        ? await updateVideoSubmission(normalizedPayload.pageId, normalizedPayload, filePayload, session)
        : await createVideoSubmission(normalizedPayload, filePayload, session);
    } else if (isUpdate) {
      createdPage = await updateReleaseSubmission(normalizedPayload.pageId, normalizedPayload, filePayload, session);
    } else if (placeholderId) {
      createdPage = await enhanceReleasePlaceholder(placeholderId, normalizedPayload, filePayload, session);
    } else {
      createdPage = await createReleaseSubmission(normalizedPayload, filePayload, session);
    }

    if (rawPayload.submissionId && uploadedAssets.length) {
      try {
        await attachAssetsToPage(rawPayload.submissionId, createdPage.id);
      } catch (error) {
        console.error("Could not link assets to page", createdPage.id, error);
      }
    }

    await saveToSchedule(createdPage);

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

      const uploadedFiles = [
        filePayload.lyricsFile?.name,
        filePayload.coverArtFile?.name,
        filePayload.thumbnailFile?.name
      ].filter(Boolean);

      const missingFields =
        formKind === "release"
          ? getMissingFields({
              releaseType: normalizedPayload.releaseType,
              formValues: normalizedPayload,
              existingAssets: {
                lyrics: Boolean(filePayload.lyricsFile) || Boolean(previousAssets.lyrics),
                coverArt: Boolean(filePayload.coverArtFile) || Boolean(previousAssets.coverArt)
              }
            })
          : getMissingFieldsForMatch({
              kind: formKind,
              formValues: normalizedPayload,
              existingAssets: {
                lyrics: Boolean(filePayload.lyricsFile) || Boolean(previousAssets.lyrics),
                coverArt: Boolean(filePayload.coverArtFile) || Boolean(previousAssets.coverArt),
                thumbnail: Boolean(filePayload.thumbnailFile) || Boolean(previousAssets.thumbnail)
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
      pageId: createdPage.id
    });
  } catch (error) {
    const message =
      error?.issues?.[0]?.message ||
      error?.message ||
      "Something went wrong while submitting the release.";

    return NextResponse.json({ error: message }, { status: 400 });
  }
}
