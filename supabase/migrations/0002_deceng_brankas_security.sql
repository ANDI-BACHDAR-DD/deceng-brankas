-- Every row belongs to one person, and only that person can see or change it.

create policy own_select on deceng_brankas.profiles for select to authenticated using (id = (select auth.uid()));
create policy own_insert on deceng_brankas.profiles for insert to authenticated
  with check (id = (select auth.uid()) and email is not distinct from ((select auth.jwt()) ->> 'email'));
create policy own_update on deceng_brankas.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy own_remove on deceng_brankas.profiles for delete to authenticated using (id = (select auth.uid()));

create policy own_select on deceng_brankas.vault_items for select to authenticated using (owner_id = (select auth.uid()));
create policy own_insert on deceng_brankas.vault_items for insert to authenticated with check (owner_id = (select auth.uid()));
create policy own_update on deceng_brankas.vault_items for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy own_remove on deceng_brankas.vault_items for delete to authenticated using (owner_id = (select auth.uid()));

create policy own_select on deceng_brankas.trusted_heirs for select to authenticated using (owner_id = (select auth.uid()));
create policy own_insert on deceng_brankas.trusted_heirs for insert to authenticated with check (owner_id = (select auth.uid()));
create policy own_update on deceng_brankas.trusted_heirs for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy own_remove on deceng_brankas.trusted_heirs for delete to authenticated using (owner_id = (select auth.uid()));

create policy own_select on deceng_brankas.heartbeat_configs for select to authenticated using (owner_id = (select auth.uid()));
create policy own_update on deceng_brankas.heartbeat_configs for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create policy own_select on deceng_brankas.handover_events for select to authenticated using (owner_id = (select auth.uid()));

-- Written down so that nobody has to guess whether it was forgotten.
create policy nobody on deceng_brankas.escrow_shares for all to anon, authenticated using (false) with check (false);

grant usage on schema deceng_brankas to anon, authenticated;
revoke all on all functions in schema deceng_brankas from public, anon;
grant execute on function deceng_brankas.is_base64(text, integer) to authenticated;

grant select, delete, update (full_name, kdf_salt_b64, kdf_iterations, wrapped_key_b64, wrapped_key_iv_b64),
  insert (id, email, full_name, kdf_salt_b64, kdf_iterations, wrapped_key_b64, wrapped_key_iv_b64, key_verifier_hash, locator_hash)
  on deceng_brankas.profiles to authenticated;
grant select, delete, insert (id, category, ciphertext_b64, iv_b64, unlock_date), update (ciphertext_b64, iv_b64, unlock_date)
  on deceng_brankas.vault_items to authenticated;
grant select, delete, insert (id, ciphertext_b64, iv_b64, share_index), update (ciphertext_b64, iv_b64, share_index)
  on deceng_brankas.trusted_heirs to authenticated;
-- How often, and how patient. Checking in goes through a function, which takes the time from the server.
grant select, update (interval_days, grace_days) on deceng_brankas.heartbeat_configs to authenticated;
grant select on deceng_brankas.handover_events to authenticated;
