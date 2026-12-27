import { NextResponse } from "next/server";
import { readAdminSessionFromRequest } from "@/lib/admin-auth";
import { fieldToViewProperty, loadFields } from "@/lib/schema-fields";

export const runtime = "nodejs";

export async function GET(request) {
  const session = await readAdminSessionFromRequest(request);

  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const fields = await loadFields();

    return NextResponse.json({ ok: true, fields: fields.map(fieldToViewProperty) });
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || "Could not load the schema." },
      { status: 500 }
    );
  }
}
