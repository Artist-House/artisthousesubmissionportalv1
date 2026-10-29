import { NextResponse } from "next/server";
import { readAdminSessionFromRequest } from "@/lib/admin-auth";
import { createReleasePlaceholder } from "@/lib/notion";
import { syncNotionPageSafely } from "@/lib/supabase";
import { placeholderPayloadSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request) {
  const session = await readAdminSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const payload = placeholderPayloadSchema.parse(await request.json());
    const { page, linkedArtist } = await createReleasePlaceholder(payload);
    const synced = await syncNotionPageSafely(page);

    return NextResponse.json({
      ok: true,
      pageId: page.id,
      id: `notion:${page.id}`,
      linkedArtist,
      syncWarning: !synced
    });
  } catch (error) {
    const message = error?.issues?.[0]?.message || error?.message || "Could not create the placeholder.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
