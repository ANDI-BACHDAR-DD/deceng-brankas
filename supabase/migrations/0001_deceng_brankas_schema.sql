-- Deceng Brankas: what the server may know. Every note, number, place, name of an heir and letter arrives as AES-256-GCM ciphertext, and
-- the checks below refuse anything that is not Base64. The key never comes here. Everything sits in its own schema, so the app shares a
-- Supabase project, and with it the accounts, with the other Deceng apps.

create schema if not exists deceng_brankas;

create function deceng_brankas.is_base64(value text, longest integer) returns boolean
  language sql immutable parallel safe set search_path = ''
  as $$ select pg_catalog.char_length(value) between 4 and longest and pg_catalog.char_length(value) % 4 = 0 and value ~ '^[A-Za-z0-9+/]+={0,2}$' $$;

create table deceng_brankas.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text check (char_length(email) <= 320),
  -- The one name in readable form. The heir portal shows it, so that a family sees whose vault it stands in front of.
  full_name text check (char_length(full_name) <= 120),
  kdf_salt_b64 text not null check (deceng_brankas.is_base64(kdf_salt_b64, 24)),
  kdf_iterations integer not null check (kdf_iterations between 600000 and 10000000),
  -- The vault key, locked by the passphrase.
  wrapped_key_b64 text not null check (deceng_brankas.is_base64(wrapped_key_b64, 64)),
  wrapped_key_iv_b64 text not null check (deceng_brankas.is_base64(wrapped_key_iv_b64, 16)),
  -- SHA-256 of values derived from the vault key by HKDF. Neither the key nor the shares can be worked out from them.
  key_verifier_hash text not null check (key_verifier_hash ~ '^[0-9a-f]{64}$'),
  locator_hash text not null unique check (locator_hash ~ '^[0-9a-f]{64}$'),
  shares_made_at timestamptz,
  -- When share 3 left the server. From then on the shares should be replaced.
  share_released_at timestamptz,
  created_at timestamptz not null default now()
);

create table deceng_brankas.vault_items (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references deceng_brankas.profiles (id) on delete cascade,
  category text not null check (category in ('BANKING', 'INSURANCE', 'PROPERTY', 'LIABILITIES', 'CAPSULE', 'MEDICAL', 'SETTINGS')),
  ciphertext_b64 text not null check (deceng_brankas.is_base64(ciphertext_b64, 262144)),
  iv_b64 text not null check (deceng_brankas.is_base64(iv_b64, 16)),
  -- For letters with a date. The server keeps such a letter back from heirs until then.
  unlock_date timestamptz check (unlock_date is null or category = 'CAPSULE'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index vault_items_owner_idx on deceng_brankas.vault_items (owner_id, created_at);
-- One medical card and one page of settings for each vault.
create unique index vault_items_single_idx on deceng_brankas.vault_items (owner_id, category) where category in ('MEDICAL', 'SETTINGS');

create table deceng_brankas.trusted_heirs (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references deceng_brankas.profiles (id) on delete cascade,
  -- Name, relationship, email and phone number, as one piece of ciphertext.
  ciphertext_b64 text not null check (deceng_brankas.is_base64(ciphertext_b64, 8192)),
  iv_b64 text not null check (deceng_brankas.is_base64(iv_b64, 16)),
  -- 2 for whoever keeps share 2, 3 for whoever hears about share 3 when it is released.
  share_index smallint not null check (share_index in (2, 3)),
  created_at timestamptz not null default now()
);
create index trusted_heirs_owner_idx on deceng_brankas.trusted_heirs (owner_id, created_at);

-- Share 3, encrypted with a key from Supabase Vault. No role of the Data API can read this table, the owner included.
create table deceng_brankas.escrow_shares (
  owner_id uuid primary key references deceng_brankas.profiles (id) on delete cascade,
  share_ciphertext bytea not null,
  created_at timestamptz not null default now()
);

create table deceng_brankas.heartbeat_configs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references deceng_brankas.profiles (id) on delete cascade,
  interval_days smallint not null default 30 check (interval_days in (15, 30, 60, 90)),
  -- After a missed check-in, three reminders share this time out between them. Then share 3 is released.
  grace_days smallint not null default 15 check (grace_days in (6, 15, 30)),
  last_checkin_at timestamptz not null default now(),
  next_due_at timestamptz not null,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'WARNING', 'TRIGGERED')),
  triggered_at timestamptz,
  updated_at timestamptz not null default now()
);
create index heartbeat_configs_due_idx on deceng_brankas.heartbeat_configs (next_due_at) where status <> 'TRIGGERED';

create table deceng_brankas.handover_events (
  id bigint generated always as identity primary key,
  owner_id uuid not null references deceng_brankas.profiles (id) on delete cascade,
  kind text not null check (kind in ('SHARES_MADE', 'CHECKED_IN', 'TRIGGERED', 'SHARE_RELEASED', 'VAULT_OPENED')),
  created_at timestamptz not null default now()
);
create index handover_events_owner_idx on deceng_brankas.handover_events (owner_id, created_at desc);

-- The due date follows from the last check-in and the interval. Nobody can write it.
create function deceng_brankas.plan_heartbeat() returns trigger
  language plpgsql set search_path = ''
  as $$
  begin
    new.next_due_at := new.last_checkin_at + pg_catalog.make_interval(days => new.interval_days);
    new.updated_at := pg_catalog.now();
    return new;
  end $$;
create trigger plan before insert or update on deceng_brankas.heartbeat_configs for each row execute function deceng_brankas.plan_heartbeat();

create function deceng_brankas.start_heartbeat() returns trigger
  language plpgsql security definer set search_path = ''
  as $$ begin insert into deceng_brankas.heartbeat_configs (owner_id) values (new.id); return new; end $$;
create trigger start_heartbeat after insert on deceng_brankas.profiles for each row execute function deceng_brankas.start_heartbeat();

create function deceng_brankas.keep_item() returns trigger
  language plpgsql set search_path = ''
  as $$
  begin
    if tg_op = 'INSERT' and (select pg_catalog.count(*) from deceng_brankas.vault_items where owner_id = new.owner_id) >= 500 then
      raise exception 'A vault holds up to 500 entries.' using errcode = 'check_violation';
    end if;
    new.updated_at := pg_catalog.now();
    return new;
  end $$;
create trigger keep before insert or update on deceng_brankas.vault_items for each row execute function deceng_brankas.keep_item();

-- Locked from the first moment. The next migration opens the tables to their owners.
alter table deceng_brankas.profiles enable row level security;
alter table deceng_brankas.vault_items enable row level security;
alter table deceng_brankas.trusted_heirs enable row level security;
alter table deceng_brankas.escrow_shares enable row level security;
alter table deceng_brankas.heartbeat_configs enable row level security;
alter table deceng_brankas.handover_events enable row level security;
