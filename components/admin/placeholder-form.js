"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { DEAL_TAG_OPTIONS } from "@/lib/release-config";

const RELEASE_TYPE_OPTIONS = [
  { value: "", label: "Not sure yet" },
  { value: "single", label: "Single" },
  { value: "album", label: "Album / EP" }
];

export default function PlaceholderForm({ initialDate = "", backHref }) {
  const router = useRouter();
  const [values, setValues] = useState({
    artist: "",
    title: "",
    releaseDate: initialDate,
    dealTags: [],
    releaseType: ""
  });
  const [artists, setArtists] = useState([]);
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/admin/artists")
      .then((response) => (response.ok ? response.json() : { artists: [] }))
      .then((body) => setArtists(body.artists || []))
      .catch(() => setArtists([]));
  }, []);

  const isRosterArtist = useMemo(() => {
    const typed = values.artist.trim().toLowerCase();
    return Boolean(typed) && artists.some((artist) => artist.name.toLowerCase() === typed);
  }, [artists, values.artist]);

  function update(key, value) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function toggleTag(tag) {
    update(
      "dealTags",
      values.dealTags.includes(tag) ? values.dealTags.filter((item) => item !== tag) : [...values.dealTags, tag]
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!values.artist.trim() || !values.title.trim() || !values.releaseDate || !values.dealTags.length) {
      setStatus("error");
      setMessage("Artist, title, release date and at least one release type are required.");
      return;
    }

    setStatus("saving");
    setMessage("");

    try {
      const response = await fetch("/api/admin/placeholders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values)
      });
      const body = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(body.error || "Could not create the placeholder.");
      }

      router.push(`/admin/releases/${encodeURIComponent(body.id)}`);
    } catch (error) {
      setStatus("error");
      setMessage(error.message);
    }
  }

  return (
    <form className="admin-detail" onSubmit={handleSubmit}>
      <div className="admin-detail__header">
        <h1 className="admin-detail__title">{values.title || "New placeholder"}</h1>
        <span className="admin-detail__kind">Placeholder</span>
      </div>
      <p className="admin-count">
        Holds the date with the basics. When the full release form comes in for this artist and title, it fills in
        this entry instead of creating a new one.
      </p>

      <section className="admin-detail__section">
        <div className="admin-detail__section-title">Release</div>
        <div className="admin-field-grid">
          <div className="admin-field">
            <label htmlFor="placeholder-artist">Artist *</label>
            <input
              id="placeholder-artist"
              list="placeholder-artist-options"
              value={values.artist}
              onChange={(event) => update("artist", event.target.value)}
              autoComplete="off"
            />
            <datalist id="placeholder-artist-options">
              {artists.map((artist) => (
                <option key={artist.id} value={artist.name} />
              ))}
            </datalist>
            {values.artist.trim() && artists.length ? (
              <span className="admin-count">
                {isRosterArtist
                  ? "Linked to the artist's page in the Artists database."
                  : "Not in the Artists database, so Drop won't link it to an artist page or create a Drive folder."}
              </span>
            ) : null}
          </div>
          <div className="admin-field">
            <label htmlFor="placeholder-title">Title *</label>
            <input
              id="placeholder-title"
              value={values.title}
              onChange={(event) => update("title", event.target.value)}
            />
          </div>
          <div className="admin-field">
            <label htmlFor="placeholder-date">Release Date *</label>
            <input
              id="placeholder-date"
              type="date"
              value={values.releaseDate}
              onChange={(event) => update("releaseDate", event.target.value)}
            />
          </div>
          <div className="admin-field">
            <label htmlFor="placeholder-type">Format</label>
            <select
              id="placeholder-type"
              value={values.releaseType}
              onChange={(event) => update("releaseType", event.target.value)}
            >
              {RELEASE_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className="admin-field admin-field--wide">
            <label>Release type *</label>
            <div className="admin-multiselect">
              {DEAL_TAG_OPTIONS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={`admin-multiselect__option${values.dealTags.includes(tag) ? " is-selected" : ""}`}
                  onClick={() => toggleTag(tag)}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {message ? <div className="admin-banner admin-banner--error">{message}</div> : null}

      <div className="admin-actions">
        <button type="submit" disabled={status === "saving"}>
          {status === "saving" ? "Scheduling…" : "Schedule placeholder"}
        </button>
        <Link href={backHref}>Back to releases</Link>
      </div>
    </form>
  );
}
