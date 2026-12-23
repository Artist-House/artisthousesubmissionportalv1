import { NextResponse } from "next/server";
import { readSessionToken, SESSION_COOKIE_NAME } from "@/lib/session";
import { getAssetStats, isStorageConfigured } from "@/lib/storage";
import { INTERNAL_EMAIL_DOMAIN } from "@/lib/release-config";

export const runtime = "nodejs";

async function isAllowed(request) {
  const secret = process.env.SYNC_SECRET;
  const provided = request.headers.get("x-sync-secret");

  if (secret && provided && provided === secret) {
    return true;
  }

  const session = await readSessionToken(request.cookies.get(SESSION_COOKIE_NAME)?.value);

  return Boolean(
    session?.authorized && session.email?.trim().toLowerCase().endsWith(INTERNAL_EMAIL_DOMAIN)
  );
}

// The bucket and table are set up by the shared database's own migrations, so this only reports.
export async function GET(request) {
  if (!(await isAllowed(request))) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  if (!isStorageConfigured()) {
    return NextResponse.json({ error: "File storage is not configured." }, { status: 400 });
  }

  try {
    return NextResponse.json({ ok: true, stats: await getAssetStats() });
  } catch (error) {
    return NextResponse.json({ error: error?.message || "Stats failed." }, { status: 500 });
  }
}
