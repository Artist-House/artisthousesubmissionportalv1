import ReleasesWorkspace from "@/components/admin/releases-workspace";
import { DEFAULT_ADMIN_VIEW } from "@/lib/admin-views";
import { editsInBeacon } from "@/lib/release-schedule";
import { listSavedViews } from "@/lib/saved-views";

export default async function AdminReleasesPage({ searchParams }) {
  const params = await searchParams;

  const [savedViews, canRemove] = await Promise.all([
    listSavedViews().catch(() => []),
    editsInBeacon().catch(() => false)
  ]);

  return (
    <ReleasesWorkspace
      initialViews={savedViews}
      initialActive={params?.view || DEFAULT_ADMIN_VIEW}
      canRemove={canRemove}
    />
  );
}
