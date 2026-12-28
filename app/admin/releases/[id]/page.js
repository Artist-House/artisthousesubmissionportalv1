import { notFound } from "next/navigation";
import ReleaseRecord from "@/components/admin/release-record";
import { RemovedRelease } from "@/components/admin/remove-release";
import { editsInBeacon, getReleaseOrRemoved } from "@/lib/release-schedule";
import { describeFields } from "@/lib/schema-fields";

export default async function AdminReleaseDetailPage({ params }) {
  const { id } = await params;

  const [row, canRemove] = await Promise.all([
    getReleaseOrRemoved(decodeURIComponent(id)).catch(() => null),
    editsInBeacon().catch(() => false)
  ]);

  // Until releases are edited in Beacon, Notion's trash is where a removed one is.
  if (!row || (row.archived_at && !canRemove)) {
    notFound();
  }

  return row.archived_at ? (
    <RemovedRelease row={row} />
  ) : (
    <ReleaseRecord row={row} fields={await describeFields()} canRemove={canRemove} />
  );
}
