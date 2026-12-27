import "server-only";

import { createClient } from "@supabase/supabase-js";

// The Artist House database that this portal shares with the Drop dashboard. It
// holds the release files, the release schedule and the admin's saved views.
//
// SHARED_SUPABASE_KEY is a limited key. It can add and read files, read the
// schedule, bring in a release through one function, and keep saved views. It
// can't open anything else in that database.

let client = null;

export function isSharedDbConfigured() {
  return Boolean(process.env.SHARED_SUPABASE_URL && process.env.SHARED_SUPABASE_KEY);
}

export function getSharedDb() {
  if (!client) {
    if (!isSharedDbConfigured()) {
      throw new Error(
        "Missing required environment variables: SHARED_SUPABASE_URL and SHARED_SUPABASE_KEY."
      );
    }

    client = createClient(
      process.env.SHARED_SUPABASE_URL.replace(/\/$/, ""),
      process.env.SHARED_SUPABASE_KEY,
      { auth: { persistSession: false } }
    );
  }

  return client;
}
