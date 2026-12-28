"use client";

import { useState } from "react";

const optionValue = (option) => option.value ?? option;
const optionLabel = (option) => option.label ?? option;

// The input for one field, by its `input`: text, url, textarea, date, select,
// select-or-text or multiselect. Options are texts, or { value, label }.
export default function FieldInput({ field, id, value, onChange, ...rest }) {
  const options = field.options || [];
  // Some older one-line fields hold several lines, which an <input> would join.
  // Decided once, so the box doesn't change while someone types in it.
  const [isLong] = useState(() => field.input === "textarea" || String(value || "").includes("\n"));

  if (field.input === "multiselect") {
    const selected = Array.isArray(value) ? value : [];
    // A choice that's no longer offered still shows on a release that has it.
    const choices = [...new Set([...options, ...selected])];

    return (
      <div id={id} className="admin-multiselect">
        {choices.map((option) => {
          const isSelected = selected.includes(option);

          return (
            <button
              key={option}
              type="button"
              aria-pressed={isSelected}
              className={`admin-multiselect__option${isSelected ? " is-selected" : ""}`}
              onClick={() =>
                onChange(isSelected ? selected.filter((item) => item !== option) : [...selected, option])
              }
            >
              {option}
            </button>
          );
        })}
      </div>
    );
  }

  const shared = { id, value: value || "", onChange: (event) => onChange(event.target.value), ...rest };

  if (field.input === "select" || field.input === "select-or-text") {
    return (
      <select {...shared}>
        <option value="">—</option>
        {value && !options.some((option) => optionValue(option) === value) ? (
          <option value={value}>{value}</option>
        ) : null}
        {options.map((option) => (
          <option key={optionValue(option)} value={optionValue(option)}>
            {optionLabel(option)}
          </option>
        ))}
      </select>
    );
  }

  if (isLong) {
    return <textarea {...shared} />;
  }

  const listId = field.suggestions ? `${id}-suggestions` : undefined;

  // Link fields also hold things like "N/A", so they aren't type="url".
  return (
    <>
      <input type={field.input === "date" ? "date" : "text"} list={listId} {...shared} />
      {listId ? (
        <datalist id={listId}>
          {field.suggestions.map((suggestion) => (
            <option key={suggestion} value={suggestion} />
          ))}
        </datalist>
      ) : null}
    </>
  );
}
