"use client";

import { create } from "zustand";
import { cloud, cloudConfigured, SESSION_KEY } from "@/lib/supabase";

interface AccountState {
  status: "loading" | "guest" | "signed-in";
  email: string | null;
  name: string;
  boot: () => Promise<void>;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const GUEST = { status: "guest", email: null, name: "" } as const;

/** Who is signed in. The account only finds the ciphertext. It can't open it. */
export const useAccount = create<AccountState>((set, get) => ({
  ...GUEST,
  status: "loading",
  async boot() {
    if (get().status !== "loading") return;
    let stored: string | null = null;
    try {
      stored = cloudConfigured ? localStorage.getItem(SESSION_KEY) : null;
    } catch {
      // No storage, no session.
    }
    if (stored) await get().refresh();
    else set(GUEST);
  },
  async refresh() {
    try {
      const { data } = await (await cloud()).auth.getSession();
      const user = data.session?.user;
      if (!user) return set(GUEST);
      const metadata: Record<string, unknown> = user.user_metadata;
      set({ status: "signed-in", email: user.email ?? null, name: typeof metadata.full_name === "string" ? metadata.full_name.slice(0, 120) : "" });
    } catch {
      set(GUEST);
    }
  },
  async signOut() {
    // Local scope signs out this device, and works without a connection.
    await (await cloud()).auth.signOut({ scope: "local" });
    set(GUEST);
  },
}));
