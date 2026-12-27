"use client";

import ReleaseForm from "@/components/admin/release-form";
import RecordExtras from "@/components/admin/record-extras";
import { saveChanges } from "@/components/admin/save-changes";
import { buildFormValues } from "@/lib/admin-form-config";

export default function ReleaseDetail({ row, kind }) {
  return (
    <>
      <ReleaseForm
        kind={kind}
        initialValues={buildFormValues(row)}
        editing
        onSubmit={(changes) => saveChanges(row.id, changes)}
        backHref="/admin/releases?view=upcoming"
      />
      <RecordExtras row={row} kind={kind} />
    </>
  );
}
