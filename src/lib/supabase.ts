"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const cloudConfigured = URL_ !== "" && KEY !== "";
/** Set when somebody asked for a link to choose a new password. */
export const RESET_KEY = "deceng-brankas-reset";
export const SESSION_KEY = "deceng-brankas-auth";

export type Cloud = SupabaseClient<Database>;
let client: Promise<Cloud> | null = null;

/** Loaded on demand: a guest never downloads the client and never contacts the account server. */
export function cloud(): Promise<Cloud> {
  if (!cloudConfigured) return Promise.reject(new Error("Accounts are not connected on this site."));
  client ??= import("@supabase/supabase-js").then(({ createClient }) =>
    createClient<Database>(URL_, KEY, {
      auth: { storageKey: SESSION_KEY, flowType: "pkce", detectSessionInUrl: false, persistSession: true, autoRefreshToken: true },
    }),
  );
  return client;
}

/** Which sign-in methods the project has switched on, so that no button leads to an error page. */
export async function googleEnabled(): Promise<boolean> {
  if (!cloudConfigured) return false;
  try {
    const response = await fetch(`${URL_}/auth/v1/settings`, { headers: { apikey: KEY } });
    const settings = (await response.json()) as { external?: { google?: boolean } };
    return settings.external?.google === true;
  } catch {
    return false;
  }
}

/** One question to the database without an account and without the client, which weighs more than the answer. */
export async function ask<T>(path: string, body?: Record<string, unknown>): Promise<T> {
  if (!cloudConfigured) throw new Error("Accounts are not connected on this site.");
  const response = await fetch(`${URL_}/rest/v1/${path}`, {
    method: body ? "POST" : "GET",
    headers: { apikey: KEY, ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) throw new Error(`The database answered ${response.status}.`);
  return (await response.json()) as T;
}
