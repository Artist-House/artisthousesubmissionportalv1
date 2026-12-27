import { NextResponse } from "next/server";
import { isCronRequest } from "@/lib/cron-auth";
import { sendWaitingMessages } from "@/lib/release-messages";

export const runtime = "nodejs";
export const maxDuration = 300;

// Messages are sent right after the save that caused them. This sends the ones
// that failed then.
export async function GET(request) {
  if (!isCronRequest(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    return NextResponse.json({ ok: true, ...(await sendWaitingMessages()) });
  } catch (error) {
    return NextResponse.json({ error: error?.message || "Sending failed." }, { status: 500 });
  }
}
