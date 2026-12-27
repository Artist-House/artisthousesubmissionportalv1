import { NextResponse } from "next/server";
import { readAdminSessionFromRequest } from "@/lib/admin-auth";
import { getSubmissionStore } from "@/lib/submissions";

export const runtime = "nodejs";

export async function GET(request) {
  const session = await readAdminSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const store = await getSubmissionStore();

    return NextResponse.json({ ok: true, artists: await store.listArtists() });
  } catch (error) {
    return NextResponse.json({ error: error?.message || "Could not load artists." }, { status: 500 });
  }
}
