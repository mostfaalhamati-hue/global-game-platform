-- Global Game Platform V2.4 additive feature tables.
-- SAFETY: additive only; does not drop, rename, truncate, or modify existing game tables/data.
-- Review and run only after checking that these table names do not already exist.
create table if not exists public.game_catalog_items (
 id uuid primary key default gen_random_uuid(), item_key text not null unique,
 title text not null, category text not null default 'item', description text not null default '',
 image_url text not null default '', price bigint not null default 0 check(price>=0),
 currency_code text not null default 'GAME', is_active boolean not null default true,
 sort_order integer not null default 0, metadata jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.game_regions (
 id uuid primary key default gen_random_uuid(), country_code text not null,
 country_name text not null, region_name text not null, is_active boolean not null default true,
 sort_order integer not null default 0, created_at timestamptz not null default now(),
 unique(country_code,region_name)
);
create table if not exists public.game_payment_methods (
 id uuid primary key default gen_random_uuid(), method_key text not null unique,
 title text not null, instructions text not null default '', account_label text not null default '',
 account_value text not null default '', is_active boolean not null default true,
 sort_order integer not null default 0, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.game_catalog_items enable row level security;
alter table public.game_regions enable row level security;
alter table public.game_payment_methods enable row level security;
-- No public policies: reads/writes are mediated by the trusted Express server.

