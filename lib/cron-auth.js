// Vercel Cron sends `Authorization: Bearer ${CRON_SECRET}` when that variable
// is set. The SYNC_SECRET header is accepted too, to start a job by hand.
export function isCronRequest(request) {
  const cronSecret = process.env.CRON_SECRET;
  const syncSecret = process.env.SYNC_SECRET;
  const provided = request.headers.get("x-sync-secret");

  if (cronSecret && request.headers.get("authorization") === `Bearer ${cronSecret}`) {
    return true;
  }

  return Boolean(syncSecret && provided && provided === syncSecret);
}
