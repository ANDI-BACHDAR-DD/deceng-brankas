-- The Data API of Supabase serves the public schema. These views and functions are the door to the schema behind it. They run with the
-- rights of whoever asks, so the policies and grants of the tables decide, and no project setting has to change.

create view public.deceng_brankas_profiles with (security_invoker = true) as
  select id, email, full_name, kdf_salt_b64, kdf_iterations, wrapped_key_b64, wrapped_key_iv_b64, key_verifier_hash, locator_hash, shares_made_at, share_released_at, created_at
  from deceng_brankas.profiles;
create view public.deceng_brankas_items with (security_invoker = true) as
  select id, owner_id, category, ciphertext_b64, iv_b64, unlock_date, created_at, updated_at from deceng_brankas.vault_items;
create view public.deceng_brankas_heirs with (security_invoker = true) as
  select id, owner_id, ciphertext_b64, iv_b64, share_index, created_at from deceng_brankas.trusted_heirs;
create view public.deceng_brankas_heartbeats with (security_invoker = true) as
  select id, owner_id, interval_days, grace_days, last_checkin_at, next_due_at, status, triggered_at, updated_at from deceng_brankas.heartbeat_configs;
create view public.deceng_brankas_events with (security_invoker = true) as
  select id, owner_id, kind, created_at from deceng_brankas.handover_events;

-- The demo vault that every visitor can open. Its passphrase is printed on the site, its family is invented, and nobody can write to it:
-- changes stay in the browser of the visitor.
create table deceng_brankas.demo_vault (
  id smallint primary key default 1 check (id = 1),
  record jsonb not null check (jsonb_typeof(record) = 'object')
);
alter table deceng_brankas.demo_vault enable row level security;
create policy anyone on deceng_brankas.demo_vault for select to anon, authenticated using (true);
grant select on deceng_brankas.demo_vault to anon, authenticated;
create view public.deceng_brankas_demo with (security_invoker = true) as select record from deceng_brankas.demo_vault;

revoke all on public.deceng_brankas_profiles, public.deceng_brankas_items, public.deceng_brankas_heirs, public.deceng_brankas_heartbeats, public.deceng_brankas_events, public.deceng_brankas_demo
  from public, anon, authenticated;
grant select, delete, update (full_name, kdf_salt_b64, kdf_iterations, wrapped_key_b64, wrapped_key_iv_b64),
  insert (id, email, full_name, kdf_salt_b64, kdf_iterations, wrapped_key_b64, wrapped_key_iv_b64, key_verifier_hash, locator_hash)
  on public.deceng_brankas_profiles to authenticated;
grant select, delete, insert (id, category, ciphertext_b64, iv_b64, unlock_date), update (ciphertext_b64, iv_b64, unlock_date) on public.deceng_brankas_items to authenticated;
grant select, delete, insert (id, ciphertext_b64, iv_b64, share_index), update (ciphertext_b64, iv_b64, share_index) on public.deceng_brankas_heirs to authenticated;
grant select, update (interval_days, grace_days) on public.deceng_brankas_heartbeats to authenticated;
grant select on public.deceng_brankas_events to authenticated;
grant select on public.deceng_brankas_demo to anon, authenticated;

create function public.deceng_brankas_deposit_share(p_share text) returns void
  language sql security invoker set search_path = '' as $$ select deceng_brankas.deposit_share(p_share) $$;
create function public.deceng_brankas_rotate(p_profile jsonb, p_items jsonb, p_heirs jsonb, p_share text) returns void
  language sql security invoker set search_path = '' as $$ select deceng_brankas.rotate(p_profile, p_items, p_heirs, p_share) $$;
create function public.deceng_brankas_check_in() returns void
  language sql security invoker set search_path = '' as $$ select deceng_brankas.check_in() $$;
create function public.deceng_brankas_release_now() returns void
  language sql security invoker set search_path = '' as $$ select deceng_brankas.release_now() $$;
create function public.deceng_brankas_tick() returns timestamptz
  language sql security invoker set search_path = '' as $$ select deceng_brankas.tick() $$;
create function public.deceng_brankas_emergency_status(p_locator text) returns jsonb
  language sql security invoker set search_path = '' as $$ select deceng_brankas.emergency_status(p_locator) $$;
create function public.deceng_brankas_emergency_vault(p_locator text, p_verifier text) returns jsonb
  language sql security invoker set search_path = '' as $$ select deceng_brankas.emergency_vault(p_locator, p_verifier) $$;

revoke all on function public.deceng_brankas_deposit_share(text), public.deceng_brankas_rotate(jsonb, jsonb, jsonb, text), public.deceng_brankas_check_in(),
  public.deceng_brankas_release_now(), public.deceng_brankas_tick(), public.deceng_brankas_emergency_status(text), public.deceng_brankas_emergency_vault(text, text)
  from public, anon, authenticated;
grant execute on function public.deceng_brankas_deposit_share(text), public.deceng_brankas_rotate(jsonb, jsonb, jsonb, text), public.deceng_brankas_check_in(),
  public.deceng_brankas_release_now() to authenticated;
grant execute on function public.deceng_brankas_tick(), public.deceng_brankas_emergency_status(text), public.deceng_brankas_emergency_vault(text, text) to anon, authenticated;
