import type { EmergencyItem, EmergencyStatus, NewHeir, NewItem, Rewrapped, KeyRow } from "@/lib/vault/backend";
import type { DemoRecord } from "@/lib/demo/store";
import type { EventRow, HeartbeatRow, HeirRow, ItemRow, ProfileRow } from "@/lib/vault/types";
import type { ShareEnvelope } from "@/lib/vault/rotation";

/** Interfaces have no index signature, and the client of Supabase asks for one. */
type Plain<T> = { [K in keyof T]: T[K] };
type Table<Row, Insert, Update> = { Row: Plain<Row>; Insert: Plain<Insert>; Update: Plain<Update>; Relationships: [] };
type Owned<Row> = Row & { owner_id: string };
type NoArgs = Record<string, never>;

/** The shape of supabase/migrations/0004_deceng_brankas_data_api.sql. */
export type Database = {
  public: {
    Tables: {
      deceng_brankas_profiles: Table<ProfileRow & { id: string; email: string | null }, KeyRow & { id: string; email: string | null; full_name: string | null }, Partial<Rewrapped> & { full_name?: string }>;
      deceng_brankas_items: Table<Owned<ItemRow>, NewItem, Pick<NewItem, "ciphertext_b64" | "iv_b64" | "unlock_date">>;
      deceng_brankas_heirs: Table<Owned<HeirRow>, NewHeir, Omit<NewHeir, "id">>;
      deceng_brankas_heartbeats: Table<Owned<HeartbeatRow>, NoArgs, Pick<HeartbeatRow, "interval_days" | "grace_days">>;
      deceng_brankas_events: Table<Owned<EventRow> & { id: number }, NoArgs, NoArgs>;
      deceng_brankas_demo: Table<{ record: DemoRecord }, NoArgs, NoArgs>;
    };
    Views: NoArgs;
    Functions: {
      deceng_brankas_deposit_share: { Args: { p_share: string }; Returns: undefined };
      deceng_brankas_rotate: { Args: { p_profile: Plain<KeyRow>; p_items: ShareEnvelope["items"]; p_heirs: ShareEnvelope["heirs"]; p_share: string }; Returns: undefined };
      deceng_brankas_check_in: { Args: NoArgs; Returns: undefined };
      deceng_brankas_release_now: { Args: NoArgs; Returns: undefined };
      deceng_brankas_tick: { Args: NoArgs; Returns: string };
      deceng_brankas_emergency_status: { Args: { p_locator: string }; Returns: Plain<EmergencyStatus> | null };
      deceng_brankas_emergency_vault: { Args: { p_locator: string; p_verifier: string }; Returns: { full_name: string | null; items: EmergencyItem[] } | null };
    };
    Enums: NoArgs;
    CompositeTypes: NoArgs;
  };
};
