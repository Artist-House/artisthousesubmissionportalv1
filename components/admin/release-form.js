"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { SCHEDULE_CATCHING_UP } from "@/components/admin/save-changes";
import {
  changedValues,
  FIELDS_BY_KIND,
  getAdminFormErrors,
  KIND_LABELS
} from "@/lib/admin-form-config";

function FieldInput({ field, value, onChange }) {
  if (field.input === "textarea") {
    return (
      <textarea
        value={value || ""}
        onChange={(event) => onChange(field.key, event.target.value)}
      />
    );
  }

  if (field.input === "select") {
    return (
      <select
        value={value || ""}
        onChange={(event) => onChange(field.key, event.target.value)}
      >
        <option value="">—</option>
        {value && !field.options.includes(value) ? <option value={value}>{value}</option> : null}
        {field.options.map((option) => (
          <option key={option} value={option}>
            {field.optionLabels?.[option] || option}
          </option>
        ))}
      </select>
    );
  }

  if (field.input === "select-or-text") {
    const isKnown = !value || field.options.includes(value);

    return (
      <select
        value={isKnown ? value || "" : "__custom__"}
        onChange={(event) => onChange(field.key, event.target.value)}
      >
        <option value="">—</option>
        {field.options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
        {!isKnown ? <option value="__custom__">{value}</option> : null}
      </select>
    );
  }

  if (field.input === "multiselect") {
    const selected = Array.isArray(value) ? value : [];

    return (
      <div className="admin-multiselect">
        {field.options.map((option) => {
          const isSelected = selected.includes(option);

          return (
            <button
              key={option}
              type="button"
              className={`admin-multiselect__option${isSelected ? " is-selected" : ""}`}
              onClick={() =>
                onChange(
                  field.key,
                  isSelected
                    ? selected.filter((item) => item !== option)
                    : [...selected, option]
                )
              }
            >
              {option}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <input
      type={field.input === "date" ? "date" : field.input === "url" ? "url" : "text"}
      value={value || ""}
      onChange={(event) => onChange(field.key, event.target.value)}
    />
  );
}

// `editing` an existing release sends onSubmit only the fields that changed.
export default function ReleaseForm({ kind, initialValues, onSubmit, backHref, editing = false }) {
  const [values, setValues] = useState(initialValues);
  const [saved, setSaved] = useState(initialValues);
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

    const errors = getAdminFormErrors(kind, values, editing ? saved : null);

    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      setStatus("error");
      setMessage("Please complete the required fields before saving.");
      return;
    }

    setFieldErrors({});

    const submitted = editing ? changedValues(kind, saved, values) : values;

    if (!Object.keys(submitted).length) {
      setStatus("success");
      setMessage("Nothing has changed since the last save.");
      return;
    }

    setStatus("saving");
    setMessage("");

    try {
      const result = await onSubmit(submitted);

      setSaved((previous) => ({ ...previous, ...submitted }));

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
                <FieldInput field={field} value={values[field.key]} onChange={handleChange} />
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
