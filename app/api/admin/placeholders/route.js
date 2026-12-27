import { NextResponse } from "next/server";
import { readAdminSessionFromRequest } from "@/lib/admin-auth";
import { getSubmissionStore } from "@/lib/submissions";
import { placeholderPayloadSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request) {
  const session = await readAdminSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const payload = placeholderPayloadSchema.parse(await request.json());
    const store = await getSubmissionStore();
    const { id, linkedArtist, saved } = await store.createPlaceholder(payload, session);

    return NextResponse.json({
      ok: true,
      pageId: id,
      id,
      linkedArtist,
      syncWarning: !saved
    });
  } catch (error) {
    const message = error?.issues?.[0]?.message || error?.message || "Could not create the placeholder.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
