-- Game platform schema. Run in Supabase SQL Editor.
create extension if not exists pgcrypto;
create table if not exists public.game_config (
 id uuid primary key default gen_random_uuid(),
 game_name text not null default 'اللعبة',
 description text not null default '',
 logo_url text not null default '',
 sound_enabled boolean not null default true,
 updated_at timestamptz not null default now()
);
create table if not exists public.game_levels (
 id uuid primary key default gen_random_uuid(),
 stage_no integer not null unique check(stage_no > 0),
 name text not null,
 boss text not null default '',
 image_url text not null default '',
 reward integer not null default 0 check(reward >= 0),
 created_at timestamptz not null default now()
);
create table if not exists public.game_assets (
 id uuid primary key default gen_random_uuid(),
 asset_key text not null unique,
 asset_type text not null default 'other' check(asset_type in ('image','audio','video','other')),
 url text not null,
 updated_at timestamptz not null default now()
);
create table if not exists public.game_players (
 telegram_id bigint primary key,
 username text,
 first_name text,
 coins bigint not null default 0 check(coins >= 0),
 xp bigint not null default 0 check(xp >= 0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.game_rooms (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 room_code text not null unique,
 voice_provider text not null default 'livekit',
 livekit_room text,
 is_active boolean not null default true,
 created_at timestamptz not null default now()
);
create table if not exists public.game_chat_messages (
 id bigint generated always as identity primary key,
 room_id uuid references public.game_rooms(id) on delete cascade,
 telegram_id bigint not null references public.game_players(telegram_id) on delete cascade,
 body text not null check(length(body) between 1 and 2000),
 created_at timestamptz not null default now()
);
alter table public.game_config enable row level security;
alter table public.game_levels enable row level security;
alter table public.game_assets enable row level security;
alter table public.game_players enable row level security;
alter table public.game_rooms enable row level security;
alter table public.game_chat_messages enable row level security;
-- لا تنشئ سياسات عامة للكتابة. الـ Worker يستخدم Service Role من الخادم فقط.
insert into public.game_config(game_name) select 'اللعبة' where not exists(select 1 from public.game_config);

create table if not exists public.game_rewards (
 id uuid primary key default gen_random_uuid(), reward_key text not null unique,
 title text not null, reward_type text not null default 'coin',
 amount bigint not null default 0 check(amount >= 0),
 probability numeric(8,5) not null default 1 check(probability between 0 and 1),
 trigger_type text not null default 'level_complete', is_active boolean not null default true,
 image_url text not null default '', sound_url text not null default '',
 max_claims_per_player integer, created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.game_wallets (
 telegram_id bigint primary key references public.game_players(telegram_id) on delete cascade,
 currency_code text not null default 'GAME', balance bigint not null default 0 check(balance >= 0),
 updated_at timestamptz not null default now()
);
create table if not exists public.game_ledger (
 id bigint generated always as identity primary key,
 telegram_id bigint not null references public.game_players(telegram_id) on delete cascade,
 transaction_type text not null check(transaction_type in ('reward','purchase','admin_adjustment','withdrawal','reversal')),
 amount bigint not null check(amount <> 0), currency_code text not null default 'GAME',
 reference text, idempotency_key text not null unique, metadata jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
create index if not exists game_ledger_player_created_idx on public.game_ledger(telegram_id,created_at desc);
alter table public.game_rewards enable row level security;
alter table public.game_wallets enable row level security;
alter table public.game_ledger enable row level security;


-- Regional voice shouts: upload recorded audio to Supabase Storage and save its public URL here.
create table if not exists public.game_voice_lines (
 id uuid primary key default gen_random_uuid(),
 title text not null, phrase text not null default '', audio_url text not null,
 country_code text not null default 'global', country_name text not null default 'عام',
 region_name text not null default '', dialect text not null default '',
 trigger_type text not null default 'victory' check(trigger_type in ('victory','hype','start','leader','league','loss','reward','general')),
 is_active boolean not null default true, created_at timestamptz not null default now()
);
create index if not exists game_voice_locale_idx on public.game_voice_lines(country_code,region_name,trigger_type) where is_active=true;

-- Competition / league foundation. Scores must be written by trusted game-server logic, not by clients.
create table if not exists public.game_leagues (
 id uuid primary key default gen_random_uuid(), name text not null, description text not null default '',
 scope text not null default 'global' check(scope in ('global','country','region')),
 country_code text not null default '', region_name text not null default '',
 starts_at timestamptz, ends_at timestamptz, status text not null default 'draft' check(status in ('draft','scheduled','live','finished','cancelled')),
 prize_description text not null default '', created_at timestamptz not null default now()
);
create table if not exists public.game_league_entries (
 id uuid primary key default gen_random_uuid(), league_id uuid not null references public.game_leagues(id) on delete cascade,
 telegram_id bigint not null references public.game_players(telegram_id) on delete cascade,
 country_code text not null default '', country_name text not null default '', region_name text not null default '',
 score bigint not null default 0 check(score>=0), wins integer not null default 0 check(wins>=0),
 updated_at timestamptz not null default now(), unique(league_id,telegram_id)
);
create index if not exists game_league_entries_rank_idx on public.game_league_entries(league_id,score desc,wins desc);
alter table public.game_voice_lines enable row level security;
alter table public.game_leagues enable row level security;
alter table public.game_league_entries enable row level security;
