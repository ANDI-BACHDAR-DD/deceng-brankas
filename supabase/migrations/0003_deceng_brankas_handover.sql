-- The handover: share 3 in escrow, the dead-man's switch, and the two questions an heir can ask.

create extension if not exists pgcrypto with schema extensions;

-- Made inside the database and kept by Supabase Vault, apart from the tables and their backups.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'deceng_brankas_escrow', 'Locks share 3 of every Deceng Brankas vault');

create function deceng_brankas.escrow_key() returns text
  language sql stable security definer set search_path = ''
  as $$ select decrypted_secret from vault.decrypted_secrets where name = 'deceng_brankas_escrow' $$;

-- What the clock says, whether or not the hourly job has come by.
create function deceng_brankas.status_now(beat deceng_brankas.heartbeat_configs) returns text
  language sql stable set search_path = ''
  as $$
    select case
      when beat.status = 'TRIGGERED' or pg_catalog.now() >= beat.next_due_at + pg_catalog.make_interval(days => beat.grace_days) then 'TRIGGERED'
      when pg_catalog.now() >= beat.next_due_at then 'WARNING'
      else 'ACTIVE'
    end
  $$;

create function deceng_brankas.me() returns uuid
  language plpgsql stable set search_path = ''
  as $$
  begin
    if auth.uid() is null then raise exception 'Sign in first.' using errcode = 'insufficient_privilege'; end if;
    return auth.uid();
  end $$;

create function deceng_brankas.keep_share(p_owner uuid, p_share text) returns void
  language plpgsql set search_path = ''
  as $$
  begin
    -- Share 3 as people read it: nineteen groups of four characters.
    if p_share !~ '^([0-9A-HJKMNP-TV-Z]{4}-){18}[0-9A-HJKMNP-TV-Z]{4}$' then raise exception 'This is not a share.' using errcode = 'check_violation'; end if;
    insert into deceng_brankas.escrow_shares (owner_id, share_ciphertext)
      values (p_owner, extensions.pgp_sym_encrypt(p_share, deceng_brankas.escrow_key(), 'cipher-algo=aes256'))
      on conflict (owner_id) do update set share_ciphertext = excluded.share_ciphertext, created_at = pg_catalog.now();
    update deceng_brankas.profiles set shares_made_at = pg_catalog.now(), share_released_at = null where id = p_owner;
    -- The switch starts to count when there is something to release.
    update deceng_brankas.heartbeat_configs set last_checkin_at = pg_catalog.now(), status = 'ACTIVE', triggered_at = null where owner_id = p_owner;
    insert into deceng_brankas.handover_events (owner_id, kind) values (p_owner, 'SHARES_MADE');
  end $$;

-- The first set of shares. Later sets come with a new vault key, because old shares would open the old one for ever.
create function deceng_brankas.deposit_share(p_share text) returns void
  language plpgsql security definer set search_path = ''
  as $$
  declare v_me uuid := deceng_brankas.me();
  begin
    perform 1 from deceng_brankas.profiles where id = v_me and shares_made_at is null for update;
    if not found then raise exception 'This vault already has shares.' using errcode = 'object_not_in_prerequisite_state'; end if;
    perform deceng_brankas.keep_share(v_me, p_share);
  end $$;

-- A new vault key: every entry and every heir again, all or nothing.
create function deceng_brankas.rotate(p_profile jsonb, p_items jsonb, p_heirs jsonb, p_share text) returns void
  language plpgsql security definer set search_path = ''
  as $$
  declare v_me uuid := deceng_brankas.me();
  begin
    perform 1 from deceng_brankas.profiles where id = v_me for update;
    if not found then raise exception 'There is no vault yet.' using errcode = 'no_data_found'; end if;
    -- An entry that another device added in the meantime would be locked with a key that is gone.
    if exists (select id from deceng_brankas.vault_items where owner_id = v_me except select (e ->> 'id')::uuid from pg_catalog.jsonb_array_elements(p_items) e)
      or exists (select id from deceng_brankas.trusted_heirs where owner_id = v_me except select (e ->> 'id')::uuid from pg_catalog.jsonb_array_elements(p_heirs) e)
    then raise exception 'The vault changed on another device.' using errcode = 'serialization_failure'; end if;

    update deceng_brankas.vault_items as item set ciphertext_b64 = e ->> 'ciphertext_b64', iv_b64 = e ->> 'iv_b64'
      from pg_catalog.jsonb_array_elements(p_items) e where item.owner_id = v_me and item.id = (e ->> 'id')::uuid;
    update deceng_brankas.trusted_heirs as heir set ciphertext_b64 = e ->> 'ciphertext_b64', iv_b64 = e ->> 'iv_b64'
      from pg_catalog.jsonb_array_elements(p_heirs) e where heir.owner_id = v_me and heir.id = (e ->> 'id')::uuid;
    update deceng_brankas.profiles set
      kdf_salt_b64 = p_profile ->> 'kdf_salt_b64', kdf_iterations = (p_profile ->> 'kdf_iterations')::integer,
      wrapped_key_b64 = p_profile ->> 'wrapped_key_b64', wrapped_key_iv_b64 = p_profile ->> 'wrapped_key_iv_b64',
      key_verifier_hash = p_profile ->> 'key_verifier_hash', locator_hash = p_profile ->> 'locator_hash'
      where id = v_me;
    perform deceng_brankas.keep_share(v_me, p_share);
  end $$;

create function deceng_brankas.check_in() returns void
  language plpgsql security definer set search_path = ''
  as $$
  declare v_me uuid := deceng_brankas.me();
  begin
    update deceng_brankas.heartbeat_configs set last_checkin_at = pg_catalog.now(), status = 'ACTIVE', triggered_at = null where owner_id = v_me;
    insert into deceng_brankas.handover_events (owner_id, kind) values (v_me, 'CHECKED_IN');
  end $$;

-- For an owner who doesn't want to wait for the clock, before an operation for example.
create function deceng_brankas.release_now() returns void
  language plpgsql security definer set search_path = ''
  as $$
  declare v_me uuid := deceng_brankas.me();
  begin
    update deceng_brankas.heartbeat_configs set status = 'TRIGGERED', triggered_at = pg_catalog.now() where owner_id = v_me and status <> 'TRIGGERED';
    if found then insert into deceng_brankas.handover_events (owner_id, kind) values (v_me, 'TRIGGERED'); end if;
  end $$;

-- Writes down what the clock has decided. It reads no input and changes nothing that status_now would not say anyway.
create function deceng_brankas.tick() returns timestamptz
  language plpgsql security definer set search_path = ''
  as $$
  begin
    update deceng_brankas.heartbeat_configs as beat set status = 'WARNING'
      from deceng_brankas.profiles as owner
      where owner.id = beat.owner_id and owner.shares_made_at is not null and beat.status = 'ACTIVE' and deceng_brankas.status_now(beat) = 'WARNING';
    with fired as (
      update deceng_brankas.heartbeat_configs as beat set status = 'TRIGGERED', triggered_at = pg_catalog.now()
        from deceng_brankas.profiles as owner
        where owner.id = beat.owner_id and owner.shares_made_at is not null and beat.status <> 'TRIGGERED' and deceng_brankas.status_now(beat) = 'TRIGGERED'
        returning beat.owner_id
    )
    insert into deceng_brankas.handover_events (owner_id, kind) select owner_id, 'TRIGGERED' from fired;
    return pg_catalog.now();
  end $$;

create function deceng_brankas.by_locator(p_locator text) returns deceng_brankas.profiles
  language sql stable set search_path = ''
  as $$
    select owner from deceng_brankas.profiles as owner
    where p_locator ~ '^[0-9a-f]{20}$' and shares_made_at is not null
      and locator_hash = pg_catalog.encode(pg_catalog.sha256(pg_catalog.decode(p_locator, 'hex')), 'hex')
  $$;

-- The first question of an heir: how does it stand? Share 3 is part of the answer once the switch has fired, and never before.
create function deceng_brankas.emergency_status(p_locator text) returns jsonb
  language plpgsql security definer set search_path = ''
  as $$
  declare
    v_owner deceng_brankas.profiles;
    v_beat deceng_brankas.heartbeat_configs;
    v_status text;
    v_share text;
  begin
    v_owner := deceng_brankas.by_locator(p_locator);
    if v_owner.id is null then return null; end if;
    select * into v_beat from deceng_brankas.heartbeat_configs where owner_id = v_owner.id;
    v_status := deceng_brankas.status_now(v_beat);
    if v_status = 'TRIGGERED' then
      select extensions.pgp_sym_decrypt(share_ciphertext, deceng_brankas.escrow_key()) into v_share from deceng_brankas.escrow_shares where owner_id = v_owner.id;
      update deceng_brankas.profiles set share_released_at = pg_catalog.now() where id = v_owner.id and share_released_at is null;
      if found then insert into deceng_brankas.handover_events (owner_id, kind) values (v_owner.id, 'SHARE_RELEASED'); end if;
    end if;
    return pg_catalog.jsonb_build_object(
      'full_name', v_owner.full_name, 'status', v_status, 'share', v_share,
      'release_at', v_beat.next_due_at + pg_catalog.make_interval(days => v_beat.grace_days));
  end $$;

-- The second question: may I have the vault? Whoever asks proves that two shares have been put together. The answer is ciphertext, and
-- a letter with a date stays here until that date.
create function deceng_brankas.emergency_vault(p_locator text, p_verifier text) returns jsonb
  language plpgsql security definer set search_path = ''
  as $$
  declare v_owner deceng_brankas.profiles;
  begin
    v_owner := deceng_brankas.by_locator(p_locator);
    if v_owner.id is null or p_verifier !~ '^[0-9a-f]{64}$'
      or v_owner.key_verifier_hash <> pg_catalog.encode(pg_catalog.sha256(pg_catalog.decode(p_verifier, 'hex')), 'hex') then return null; end if;
    if not exists (select 1 from deceng_brankas.handover_events where owner_id = v_owner.id and kind = 'VAULT_OPENED' and created_at > pg_catalog.now() - interval '1 hour') then
      insert into deceng_brankas.handover_events (owner_id, kind) values (v_owner.id, 'VAULT_OPENED');
    end if;
    return pg_catalog.jsonb_build_object('full_name', v_owner.full_name, 'items', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', item.id, 'category', item.category, 'unlock_date', item.unlock_date, 'created_at', item.created_at, 'updated_at', item.updated_at,
        'ciphertext_b64', case when item.unlock_date > pg_catalog.now() then null else item.ciphertext_b64 end,
        'iv_b64', case when item.unlock_date > pg_catalog.now() then null else item.iv_b64 end) order by item.created_at)
      from deceng_brankas.vault_items as item where item.owner_id = v_owner.id and item.category <> 'SETTINGS'), '[]'::jsonb));
  end $$;

revoke all on all functions in schema deceng_brankas from public, anon;
grant execute on function deceng_brankas.is_base64(text, integer) to authenticated;
grant execute on function deceng_brankas.deposit_share(text), deceng_brankas.rotate(jsonb, jsonb, jsonb, text), deceng_brankas.check_in(), deceng_brankas.release_now() to authenticated;
grant execute on function deceng_brankas.emergency_status(text), deceng_brankas.emergency_vault(text, text), deceng_brankas.tick() to anon, authenticated;
