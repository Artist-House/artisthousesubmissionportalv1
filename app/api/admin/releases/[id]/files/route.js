import { NextResponse } from "next/server";
import { readAdminSessionFromRequest } from "@/lib/admin-auth";
import { getRelease } from "@/lib/release-schedule";
import { updateColumns } from "@/lib/releases";
import { ASSET_KINDS, recordAsset } from "@/lib/storage";

export const runtime = "nodejs";

const FILE_KINDS = ["cover_art", "lyrics", "thumbnail"];

// Puts a file in place of the release's cover art, lyrics or thumbnail:
// { kind, upload } for one that's in storage now, { kind, url } for a link, or
// { kind } to take it off.
export async function PUT(request, { params }) {
  const session = await readAdminSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const { id } = await params;
    const row = await getRelease(decodeURIComponent(id));

    if (!row) {
      return NextResponse.json({ error: "Release not found." }, { status: 404 });
    }

    const { kind, upload, url } = await request.json();

    if (!FILE_KINDS.includes(kind)) {
      return NextResponse.json({ error: "This kind of file can't be changed here." }, { status: 400 });
    }

    const files = [];

    if (upload) {
      // Uploads for a release are stored under its own id.
      if (!String(upload.storagePath || "").startsWith(`${row.id}/${kind}/`)) {
        return NextResponse.json({ error: "That file wasn't uploaded for this release." }, { status: 400 });
      }

      const asset = await recordAsset({
        submissionId: row.id,
        notionPageId: row.id,
        kind,
        storagePath: upload.storagePath,
        fileName: upload.fileName || "file",
        mimeType: upload.mimeType,
        sizeBytes: upload.sizeBytes,
        uploadedBy: session.email
      });

      files.push({ name: asset.file_name, url: `${request.nextUrl.origin}/api/assets/${asset.asset_id}/download` });
    } else if (url) {
      if (!/^https?:\/\/\S+$/i.test(url)) {
        return NextResponse.json({ error: `"${url}" is not a web link.` }, { status: 400 });
      }

      files.push({ name: `${ASSET_KINDS[kind].label} URL`, url });
    }

    return NextResponse.json(await updateColumns(row, {}, session, { [kind]: files }));
  } catch (error) {
    return NextResponse.json({ error: error?.message || "Could not change the file." }, { status: 400 });
  }
}
