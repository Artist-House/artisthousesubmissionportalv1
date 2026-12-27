import { NextResponse } from "next/server";
import { readAdminSessionFromRequest } from "@/lib/admin-auth";
import { getRelease } from "@/lib/release-schedule";
import { updateRelease } from "@/lib/releases";
import { parseAdminChanges } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(request, { params }) {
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

    return NextResponse.json({ ok: true, row });
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || "Could not load the release." },
      { status: 500 }
    );
  }
}

export async function PATCH(request, { params }) {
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

    if (!row.legacy_notion_page_id) {
      return NextResponse.json(
        { error: "This record has no linked Notion page, so it can't be edited here yet." },
        { status: 409 }
      );
    }

    const { changes } = await request.json();

    // Pages opened before this version sent the whole form, which overwrote
    // fields nobody had touched.
    if (!changes) {
      return NextResponse.json(
        { error: "Beacon has been updated. Reload this page, then make your change again." },
        { status: 409 }
      );
    }

    const parsed = parseAdminChanges(row.kind, changes);

    if (!Object.keys(parsed).length) {
      return NextResponse.json({ ok: true, id: row.id });
    }

    return NextResponse.json({ ...(await updateRelease(row, parsed)), id: row.id });
  } catch (error) {
    const message =
      error?.issues?.[0]?.message || error?.message || "Could not update the release.";

    return NextResponse.json({ error: message }, { status: 400 });
  }
}
