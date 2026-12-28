import "server-only";

import { after } from "next/server";
import { getAdminView } from "@/lib/admin-views";
import { sendWaitingMessages } from "@/lib/release-messages";
import { getSharedDb } from "@/lib/shared-db";
import { syncNotionPageSafely } from "@/lib/supabase";

// The release schedule in the shared Artist House database: one row per
// release, with plain dates, lists and checkboxes. A release that came from
// Notion has its page id as its id.

const PAGE_SIZE = 50;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function selectSchedule(options) {
  return getSharedDb().from("releases_view").select("*", options);
}

// Every release that hasn't been removed. `releases_view` adds the worked-out
// fields (Missing Assets, Assets Due Date, the reversion dates).
export function selectReleases(options) {
  return selectSchedule(options).is("archived_at", null);
}

// Releases in the given month ("2026-12") of a date column.
export function inMonth(query, column, month) {
  if (!/^\d{4}-\d{2}$/.test(month || "")) {
    return query;
  }

  const [year, monthNumber] = month.split("-").map(Number);
  const nextMonth =
    monthNumber === 12
      ? `${year + 1}-01-01`
      : `${year}-${String(monthNumber + 1).padStart(2, "0")}-01`;

  return query.gte(column, `${month}-01`).lt(column, nextMonth);
}

export function matchingSearch(query, q) {
  const term = String(q || "").replace(/[%_,()"]/g, " ").trim();

  return term
    ? query.or(`title.ilike.%${term}%,display_artist.ilike.%${term}%,label_name.ilike.%${term}%`)
    : query;
}

function quoteForIn(values) {
  return `(${values.map((value) => `"${value}"`).join(",")})`;
}

function applyFilter(query, filter) {
  const value = typeof filter.value === "function" ? filter.value() : filter.value;

  switch (filter.op) {
    case "eq":
      return query.eq(filter.col, value);
    case "neq":
      return query.neq(filter.col, value);
    case "gt":
      return query.gt(filter.col, value);
    case "gte":
      return query.gte(filter.col, value);
    case "lte":
      return query.lte(filter.col, value);
    case "in":
      return query.in(filter.col, value);
    case "not.in":
      return query.not(filter.col, "in", quoteForIn(value));
    case "is":
      return query.is(filter.col, value);
    case "not.is":
      return query.not(filter.col, "is", value);
    case "contains":
      return query.contains(filter.col, value);
    case "overlaps":
      return query.overlaps(filter.col, value);
    default:
      throw new Error(`Unknown view filter op: ${filter.op}`);
  }
}

// One page of a built-in view.
export async function listReleases({ view, q = "", month = "", page = 1 } = {}) {
  const viewDefinition = getAdminView(view);
  const pageNumber = Math.max(1, Number(page) || 1);
  const from = (pageNumber - 1) * PAGE_SIZE;
  let query = viewDefinition.removed
    ? selectSchedule({ count: "exact" }).not("archived_at", "is", null)
    : selectReleases({ count: "exact" });

  for (const filter of viewDefinition.filters) {
    query = applyFilter(query, filter);
  }

  query = matchingSearch(inMonth(query, "release_date", month), q);

  const { data, error, count } = await query
    .order(viewDefinition.sort.col, {
      ascending: viewDefinition.sort.dir === "asc",
      nullsFirst: false
    })
    // Many releases share a date. Without this, one could show on two pages.
    .order("id")
    .range(from, from + PAGE_SIZE - 1);

  if (error) {
    throw new Error(error.message);
  }

  return {
    rows: data || [],
    total: count || 0,
    page: pageNumber,
    pageSize: PAGE_SIZE
  };
}

async function findRelease(id, select) {
  // Links from before the move look like "notion:<page id>".
  const releaseId = String(id || "").replace(/^notion:/, "");

  if (!UUID.test(releaseId)) {
    return null;
  }

  const { data, error } = await select().eq("id", releaseId).maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function getRelease(id) {
  return findRelease(id, selectReleases);
}

// A release's own page also opens one that was removed.
export async function getReleaseOrRemoved(id) {
  return findRelease(id, selectSchedule);
}

async function callSchedule(name, args) {
  const { data, error } = await getSharedDb().rpc(name, args);

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

// Drop's roster.
export async function listArtists() {
  const { data, error } = await getSharedDb().from("artists").select("id, name").order("name");

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

// Where releases are edited: Notion, or the schedule itself. One switch in the
// database decides, and the database refuses saves from the other side, so this
// is asked for every save and never remembered.
export async function editsInBeacon() {
  return callSchedule("beacon_is_editor");
}

// Saving straight to the schedule: { column: value, ... }, plus `files`. The
// database cleans the values, refuses what a field can't hold, and records who
// made the change. It also does what Notion's automations did: the extra
// versions of a new release, and messages for the team, which go out once the
// save has been answered.
async function saveInSchedule(name, args) {
  const saved = await callSchedule(name, args);

  after(async () => {
    try {
      await sendWaitingMessages();
    } catch (error) {
      console.error("Release messages not sent:", error?.message);
    }
  });

  return saved;
}

export async function createInSchedule(release, email) {
  return saveInSchedule("beacon_create_release", { release, by_whom: email });
}

export async function updateInSchedule(id, changes, email) {
  return saveInSchedule("beacon_update_release", { release_id: id, changes, by_whom: email });
}

// Takes a release off the schedule, or brings it back. Nothing on it is lost.
export async function setRemoved(id, removed, email) {
  return callSchedule("beacon_set_removed", { release_id: id, removed, by_whom: email });
}

async function saveToSharedSchedule(page) {
  try {
    await callSchedule("beacon_save_release", { page });

    return true;
  } catch (error) {
    console.error("Release schedule not updated for page", page?.id, error?.message);
    return false;
  }
}

// While Notion takes the edits, the page it returns goes into the schedule, and
// into this portal's old database, which the previous version of the admin
// reads: that keeps going back possible. Never fails a save: Drop reads
// Notion's edits into the schedule every few minutes, so a miss is caught up.
export async function saveToSchedule(page) {
  const [saved] = await Promise.all([saveToSharedSchedule(page), syncNotionPageSafely(page)]);

  return saved;
}
