import { NextResponse } from "next/server";
import { readAdminSessionFromRequest } from "@/lib/admin-auth";
import { listArtists } from "@/lib/notion";

export const runtime = "nodejs";

export async function GET(request) {
  const session = await readAdminSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    return NextResponse.json({ ok: true, artists: await listArtists() });
  } catch (error) {
    return NextResponse.json({ error: error?.message || "Could not load artists." }, { status: 500 });
  }
}
