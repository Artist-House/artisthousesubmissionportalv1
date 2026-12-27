import { NextResponse } from "next/server";
import { isCronRequest } from "@/lib/cron-auth";
import { fetchAllReleaseSchedulePages } from "@/lib/notion";
import {
  getMirrorCounts,
  isSupabaseConfigured,
  syncNotionPagesToSupabase
} from "@/lib/supabase";

export const runtime = "nodejs";
export const maxDuration = 300;

// Invoked by Vercel Cron (see vercel.json).
export async function GET(request) {
  if (!isCronRequest(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 400 });
  }

  const startedAt = Date.now();

  try {
    const pages = await fetchAllReleaseSchedulePages();
    const { synced, unifiedSynced, failed } = await syncNotionPagesToSupabase(pages);

    return NextResponse.json({
      ok: failed.length === 0,
      pagesFetched: pages.length,
      releaseScheduleRowsSynced: synced,
      unifiedRowsSynced: unifiedSynced,
      failedCount: failed.length,
      failures: failed.slice(0, 5),
      tableCounts: await getMirrorCounts(),
      durationMs: Date.now() - startedAt
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error?.message || "Sync failed.",
        durationMs: Date.now() - startedAt
      },
      { status: 500 }
    );
  }
}
