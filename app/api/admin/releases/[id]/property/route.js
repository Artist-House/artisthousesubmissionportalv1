import { NextResponse } from "next/server";
import { readAdminSessionFromRequest } from "@/lib/admin-auth";
import { getRelease } from "@/lib/release-schedule";
import { updateColumns } from "@/lib/releases";

export const runtime = "nodejs";

// Sets one property on one release — Notion first, then the release schedule.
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
        { error: "This record has no linked Notion page." },
        { status: 409 }
      );
    }

    const body = await request.json();

    return NextResponse.json(await updateColumns(row, { [body?.column]: body?.value }));
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || "Could not update the field." },
      { status: 400 }
    );
  }
}
