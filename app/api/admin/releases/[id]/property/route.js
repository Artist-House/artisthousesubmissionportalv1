import { NextResponse } from "next/server";
import { readAdminSessionFromRequest } from "@/lib/admin-auth";
import { setNotionProperty } from "@/lib/notion";
import { getRelease, saveToSchedule } from "@/lib/release-schedule";
import { loadFields } from "@/lib/schema-fields";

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
    const field = (await loadFields()).find((candidate) => candidate.column_name === body?.column);

    if (!field?.editable || !field.notion_property_id) {
      return NextResponse.json({ error: "This field can't be edited here." }, { status: 400 });
    }

    const page = await setNotionProperty(
      row.legacy_notion_page_id,
      field.notion_property_id,
      body?.value
    );

    const saved = await saveToSchedule(page);

    return NextResponse.json({ ok: true, syncWarning: !saved });
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || "Could not update the field." },
      { status: 400 }
    );
  }
}
