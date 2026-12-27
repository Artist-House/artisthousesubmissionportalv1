import {
  archiveAllowlistUser,
  createAllowlistUser,
  isEmailAllowed,
  listAllowlistUsers,
  updateAllowlistUser
} from "@/lib/notion";
import { editsInBeacon } from "@/lib/release-schedule";
import { getSharedDb } from "@/lib/shared-db";
import { getSupabaseAdmin } from "@/lib/supabase";

// Partners who may sign in. Kept in `portal_users` in the shared database once
// releases are edited in Beacon. Until then the Notion users DB decides, and
// every change here is copied into `portal_users` and into this portal's old
// `users` table, so they stay in step. A copy that fails never fails the edit —
// it surfaces as syncWarning.

const USERS_TABLE = "users";

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

export function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function userRowFromPage(page, email) {
  return {
    notion_page_id: page.id,
    notion_url: page.url ?? null,
    notion_public_url: page.public_url ?? null,
    notion_created_time: page.created_time ?? null,
    notion_last_edited_time: page.last_edited_time ?? null,
    notion_archived: Boolean(page.archived || page.is_archived),
    notion_in_trash: Boolean(page.in_trash),
    notion_icon: page.icon ?? null,
    notion_cover: page.cover ?? null,
    notion_properties_raw: page.properties ?? {},
    notion_page_raw: page,
    name: email
  };
}

async function mirrorUpsert(page, email) {
  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from(USERS_TABLE)
      .upsert(userRowFromPage(page, email), { onConflict: "notion_page_id" });

    if (error) {
      throw new Error(error.message);
    }

    return true;
  } catch (error) {
    console.error("Allowlist mirror failed for page", page?.id, error);
    return false;
  }
}

async function mirrorDelete(pageId) {
  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from(USERS_TABLE).delete().eq("notion_page_id", pageId);

    if (error) {
      throw new Error(error.message);
    }

    return true;
  } catch (error) {
    console.error("Allowlist mirror delete failed for page", pageId, error);
    return false;
  }
}

// portal_users keeps people who were taken off the list, as inactive.
async function portalUsers(build) {
  const { data, error } = await build(getSharedDb().from("portal_users")).select(
    "id, email, active, created_at, updated_at"
  );

  if (error) {
    throw Object.assign(new Error(error.message), { code: error.code });
  }

  return data;
}

function changedBy(session) {
  return { updated_by: session.email, updated_at: new Date().toISOString() };
}

function alreadyListed(email) {
  return new Error(`${email} is already on the allowlist.`);
}

// Nothing comes back when the address is already on the list.
async function addPortalUser(email, session) {
  const [returning] = await portalUsers((table) =>
    table.update({ active: true, ...changedBy(session) }).eq("email", email).eq("active", false)
  );

  if (returning) {
    return returning;
  }

  try {
    const [added] = await portalUsers((table) =>
      table.insert({ email, created_by: session.email, updated_by: session.email })
    );

    return added;
  } catch (error) {
    // 23505: there already is one with this address.
    if (error.code === "23505") {
      return null;
    }

    throw error;
  }
}

async function editPortalUser(match, email, session) {
  try {
    const [edited] = await portalUsers((table) =>
      table.update({ email, ...changedBy(session) }).match(match)
    );

    return edited;
  } catch (error) {
    if (error.code === "23505") {
      throw new Error(`${email} is on the allowlist, or was before. Add it instead.`);
    }

    throw error;
  }
}

async function removePortalUser(match, session) {
  const [removed] = await portalUsers((table) =>
    table.update({ active: false, ...changedBy(session) }).match(match)
  );

  return removed;
}

async function copied(change) {
  try {
    await change();

    return true;
  } catch (error) {
    console.error("Allowlist copy failed:", error);
    return false;
  }
}

async function emailOfPage(pageId) {
  return normalizeEmail((await listAllowlistUsers()).find((user) => user.pageId === pageId)?.email);
}

export async function isAllowedUser(email) {
  if (!(await editsInBeacon())) {
    return isEmailAllowed(email);
  }

  const { data, error } = await getSharedDb()
    .from("portal_users")
    .select("id")
    .eq("email", normalizeEmail(email))
    .eq("active", true);

  if (error) {
    throw new Error(error.message);
  }

  return data.length > 0;
}

export async function getAllowlist() {
  if (await editsInBeacon()) {
    const { data, error } = await getSharedDb()
      .from("portal_users")
      .select("id, email, created_at, updated_at")
      .eq("active", true)
      .order("email");

    if (error) {
      throw new Error(error.message);
    }

    return data.map((user) => ({
      pageId: user.id,
      email: user.email,
      createdAt: user.created_at,
      updatedAt: user.updated_at
    }));
  }

  const users = await listAllowlistUsers();

  return users.map(({ pageId, email, createdAt, updatedAt }) => ({
    pageId,
    email,
    createdAt,
    updatedAt
  }));
}

export async function addAllowedUser(email, session) {
  const normalized = normalizeEmail(email);

  if (await editsInBeacon()) {
    const added = await addPortalUser(normalized, session);

    if (!added) {
      throw alreadyListed(normalized);
    }

    return { pageId: added.id, email: normalized, syncWarning: false };
  }

  const existing = await listAllowlistUsers();

  if (existing.some((user) => normalizeEmail(user.email) === normalized)) {
    throw alreadyListed(normalized);
  }

  const page = await createAllowlistUser(normalized);
  const synced = [
    await mirrorUpsert(page, normalized),
    await copied(() => addPortalUser(normalized, session))
  ].every(Boolean);

  return { pageId: page.id, email: normalized, syncWarning: !synced };
}

export async function editAllowedUser(pageId, email, session) {
  const normalized = normalizeEmail(email);

  if (await editsInBeacon()) {
    if (!(await editPortalUser({ id: pageId }, normalized, session))) {
      throw new Error("That person is no longer on the allowlist.");
    }

    return { pageId, email: normalized, syncWarning: false };
  }

  const existing = await listAllowlistUsers();

  if (
    existing.some(
      (user) => user.pageId !== pageId && normalizeEmail(user.email) === normalized
    )
  ) {
    throw alreadyListed(normalized);
  }

  const before = normalizeEmail(existing.find((user) => user.pageId === pageId)?.email);
  const page = await updateAllowlistUser(pageId, normalized);
  const synced = [
    await mirrorUpsert(page, normalized),
    await copied(
      async () =>
        (await editPortalUser({ email: before }, normalized, session)) ||
        (await addPortalUser(normalized, session))
    )
  ].every(Boolean);

  return { pageId, email: normalized, syncWarning: !synced };
}

export async function removeAllowedUser(pageId, session) {
  if (await editsInBeacon()) {
    await removePortalUser({ id: pageId }, session);

    return { pageId, syncWarning: false };
  }

  const email = await emailOfPage(pageId);

  await archiveAllowlistUser(pageId);

  const synced = [
    await mirrorDelete(pageId),
    await copied(() => removePortalUser({ email }, session))
  ].every(Boolean);

  return { pageId, syncWarning: !synced };
}
