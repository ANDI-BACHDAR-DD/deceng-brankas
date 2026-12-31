"use client";

import { ask, cloud, type Cloud } from "@/lib/supabase";
import type { Backend, EmergencyDesk, EmergencyItem, EmergencyStatus } from "./backend";

/** Says what to do next. The raw messages of the database are written for developers. */
function explain(problem: { message: string; code?: string }): Error {
  if (problem.message.includes("another device")) return new Error("This vault changed on another device. Lock it, open it again, and repeat the step.");
  if (problem.message.includes("500 entries")) return new Error("This vault is full. It holds up to 500 entries.");
  if (problem.message.includes("already has shares")) return new Error("This vault already has shares. Lock it and open it again to see them.");
  if (/fetch|network/i.test(problem.message)) return new Error("No connection. Nothing was saved. Check your internet and try again.");
  return new Error("That wasn't saved. Try again in a moment.");
}
async function done(answer: PromiseLike<{ error: { message: string; code?: string } | null }>): Promise<void> {
  const { error } = await answer;
  if (error) throw explain(error);
}
async function me(db: Cloud): Promise<{ id: string; email: string | null }> {
  const { data } = await db.auth.getSession();
  if (!data.session) throw new Error("You are signed out. Sign in again.");
  return { id: data.session.user.id, email: data.session.user.email ?? null };
}

export const cloudBackend: Backend = {
  async load() {
    const db = await cloud();
    const { id } = await me(db);
    const [profile, items, heirs, heartbeat, events] = await Promise.all([
      db.from("deceng_brankas_profiles").select("*").eq("id", id).maybeSingle(),
      db.from("deceng_brankas_items").select("*").order("created_at"),
      db.from("deceng_brankas_heirs").select("*").order("created_at"),
      db.from("deceng_brankas_heartbeats").select("*").maybeSingle(),
      db.from("deceng_brankas_events").select("*").order("created_at", { ascending: false }).limit(50),
    ]);
    if (profile.error ?? items.error ?? heirs.error ?? heartbeat.error ?? events.error) throw new Error("Your vault couldn't be reached. Check your connection and try again.");
    if (!profile.data || !heartbeat.data) return null;
    return { profile: profile.data, items: items.data ?? [], heirs: heirs.data ?? [], heartbeat: heartbeat.data, events: events.data ?? [] };
  },
  async create(key, fullName) {
    const db = await cloud();
    await done(db.from("deceng_brankas_profiles").insert({ ...(await me(db)), full_name: fullName, ...key }));
  },
  async saveItem(item) {
    const db = await cloud();
    const { ciphertext_b64, iv_b64, unlock_date } = item;
    const { data, error } = await db.from("deceng_brankas_items").update({ ciphertext_b64, iv_b64, unlock_date }).eq("id", item.id).select("id");
    if (error) throw explain(error);
    if (data.length === 0) await done(db.from("deceng_brankas_items").insert(item));
  },
  async removeItem(id) {
    await done((await cloud()).from("deceng_brankas_items").delete().eq("id", id));
  },
  async saveHeir(heir) {
    const db = await cloud();
    const { ciphertext_b64, iv_b64, share_index } = heir;
    const { data, error } = await db.from("deceng_brankas_heirs").update({ ciphertext_b64, iv_b64, share_index }).eq("id", heir.id).select("id");
    if (error) throw explain(error);
    if (data.length === 0) await done(db.from("deceng_brankas_heirs").insert(heir));
  },
  async removeHeir(id) {
    await done((await cloud()).from("deceng_brankas_heirs").delete().eq("id", id));
  },
  async rewrap(key) {
    const db = await cloud();
    await done(db.from("deceng_brankas_profiles").update(key).eq("id", (await me(db)).id));
  },
  async depositShare(code) {
    await done((await cloud()).rpc("deceng_brankas_deposit_share", { p_share: code }));
  },
  async rotate({ profile, items, heirs, escrow }) {
    await done((await cloud()).rpc("deceng_brankas_rotate", { p_profile: profile, p_items: items, p_heirs: heirs, p_share: escrow }));
  },
  async checkIn() {
    await done((await cloud()).rpc("deceng_brankas_check_in"));
  },
  async plan(interval_days, grace_days) {
    const db = await cloud();
    await done(db.from("deceng_brankas_heartbeats").update({ interval_days, grace_days }).eq("owner_id", (await me(db)).id));
  },
  async releaseNow() {
    await done((await cloud()).rpc("deceng_brankas_release_now"));
  },
  async removeVault() {
    const db = await cloud();
    await done(db.from("deceng_brankas_profiles").delete().eq("id", (await me(db)).id));
  },
};

/** For heirs, who have no account. The locator is in every share; the verifier proves that two of them were joined. */
export const cloudDesk: EmergencyDesk = {
  status: (locator) => ask<EmergencyStatus | null>("rpc/deceng_brankas_emergency_status", { p_locator: locator }),
  vault: (locator, verifier) => ask<{ full_name: string | null; items: EmergencyItem[] } | null>("rpc/deceng_brankas_emergency_vault", { p_locator: locator, p_verifier: verifier }),
};
