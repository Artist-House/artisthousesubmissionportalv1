import { NextResponse } from "next/server";
import { readAdminSessionFromRequest } from "@/lib/admin-auth";
import { getRelease } from "@/lib/release-schedule";
import { updateColumns } from "@/lib/releases";

export const runtime = "nodejs";

// Sets one field on one release.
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

    const body = await request.json();

    return NextResponse.json(await updateColumns(row, { [body?.column]: body?.value }, session));
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || "Could not update the field." },
      { status: 400 }
    );
  }
}
