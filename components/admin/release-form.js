"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import FieldInput from "@/components/admin/field-input";
import { SCHEDULE_CATCHING_UP } from "@/components/admin/save-changes";
import { FIELDS_BY_KIND, getAdminFormErrors, KIND_LABELS } from "@/lib/admin-form-config";

// The form for a new release. One that exists has its own page: release-record.js.
export default function ReleaseForm({ kind, initialValues, onSubmit, backHref }) {
  const [values, setValues] = useState(initialValues);
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const fields = FIELDS_BY_KIND[kind] || [];
  const sections = useMemo(() => {
    const grouped = [];

    for (const field of fields) {
      if (field.showIf && !field.showIf(values)) {
        continue;
      }

      const existing = grouped.find((section) => section.title === field.section);

      if (existing) {
        existing.fields.push(field);
      } else {
        grouped.push({ title: field.section, fields: [field] });
      }
    }

    return grouped;
  }, [fields, values]);

  function handleChange(key, value) {
    setValues((previous) => ({ ...previous, [key]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const errors = getAdminFormErrors(kind, values);

    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      setStatus("error");
      setMessage("Please complete the required fields before saving.");
      return;
    }

    setFieldErrors({});
    setStatus("saving");
    setMessage("");

    try {
      const result = await onSubmit(values);

      if (result?.syncWarning) {
        setStatus("warning");
        setMessage(SCHEDULE_CATCHING_UP);
      } else {
        setStatus("success");
        setMessage("Saved.");
      }
    } catch (submitError) {
      setStatus("error");
      setMessage(submitError.message || "Could not save the release.");
    }
  }

  return (
    <form className="admin-detail" onSubmit={handleSubmit}>
      <div className="admin-detail__header">
        <h1 className="admin-detail__title">
          {values.title || "Untitled release"}
        </h1>
        <span className="admin-detail__kind">{KIND_LABELS[kind] || kind}</span>
      </div>

      {sections.map((section) => (
        <section key={section.title} className="admin-detail__section">
          <div className="admin-detail__section-title">{section.title}</div>
          <div className="admin-field-grid">
            {section.fields.map((field) => (
              <div
                key={field.key}
                className={`admin-field${field.input === "textarea" || field.input === "multiselect" ? " admin-field--wide" : ""}`}
              >
                <label htmlFor={`admin-field-${field.key}`}>
                  {field.label}
                  {field.required ? " *" : ""}
                </label>
                <FieldInput
                  field={field}
                  id={`admin-field-${field.key}`}
                  value={values[field.key]}
                  onChange={(value) => handleChange(field.key, value)}
                />
                {fieldErrors[field.key] ? (
                  <span className="admin-field__error">{fieldErrors[field.key]}</span>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ))}

      {message ? (
        <div
          className={`admin-banner admin-banner--${
            status === "error" ? "error" : status === "warning" ? "warning" : "success"
          }`}
        >
          {message}
        </div>
      ) : null}

      <div className="admin-actions">
        <button type="submit" disabled={status === "saving"}>
          {status === "saving" ? "Saving…" : "Save release"}
        </button>
        <Link href={backHref}>Back to releases</Link>
      </div>
    </form>
  );
}
