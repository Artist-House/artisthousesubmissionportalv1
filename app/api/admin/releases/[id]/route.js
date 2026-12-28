import { NextResponse } from "next/server";
import { readAdminSessionFromRequest } from "@/lib/admin-auth";
import { getRelease } from "@/lib/release-schedule";
import { updateColumns } from "@/lib/releases";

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

    const { columns } = await request.json();

    // Pages opened before this version sent the fields under other names.
    if (!columns) {
      return NextResponse.json(
        { error: "Beacon has been updated. Reload this page, then make your change again." },
        { status: 409 }
      );
    }

    return NextResponse.json(await updateColumns(row, columns, session));
  } catch (error) {
    return NextResponse.json({ error: error?.message || "Could not update the release." }, { status: 400 });
  }
}
