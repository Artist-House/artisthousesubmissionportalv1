import { NextResponse } from "next/server";
import { readAdminSessionFromRequest } from "@/lib/admin-auth";
import { getReleaseOrRemoved, setRemoved } from "@/lib/release-schedule";

export const runtime = "nodejs";

// Takes a release off the schedule, or brings it back: { removed: true | false }.
export async function PUT(request, { params }) {
  const session = await readAdminSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const { id } = await params;
    const { removed } = await request.json();

    if (typeof removed !== "boolean") {
      return NextResponse.json({ error: "Say whether to remove it or bring it back." }, { status: 400 });
    }

    const row = await getReleaseOrRemoved(decodeURIComponent(id));

    if (!row) {
      return NextResponse.json({ error: "Release not found." }, { status: 404 });
    }

    await setRemoved(row.id, removed, session.email);

    return NextResponse.json({ ok: true, id: row.id });
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || "Could not change the release." },
      { status: 400 }
    );
  }
}
