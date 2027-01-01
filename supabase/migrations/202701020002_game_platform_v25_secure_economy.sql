-- Global Game Platform V2.5 secure economy and player inventory.
-- Depends on V2.4 game_catalog_items and existing game_players/game_wallets/game_ledger.
-- Additive only: no existing records or tables are removed.

-- Player-owned inventory and atomic server-authoritative purchases.
create table if not exists public.game_player_inventory (
 id uuid primary key default gen_random_uuid(),
 telegram_id bigint not null references public.game_players(telegram_id) on delete cascade,
 item_key text not null references public.game_catalog_items(item_key) on delete restrict,
 quantity integer not null default 1 check (quantity > 0),
 acquired_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique (telegram_id, item_key)
);
alter table public.game_player_inventory enable row level security;

create or replace function public.game_purchase_item(
 p_telegram_id bigint,
 p_item_key text,
 p_idempotency_key text
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
 v_item public.game_catalog_items%rowtype;
 v_wallet public.game_wallets%rowtype;
 v_existing public.game_ledger%rowtype;
begin
 if p_telegram_id is null or p_telegram_id <= 0 or coalesce(length(trim(p_item_key)),0)=0
    or coalesce(length(trim(p_idempotency_key)),0)<8 then
   return jsonb_build_object('error','invalid_request');
 end if;

 select * into v_existing from public.game_ledger
  where idempotency_key=p_idempotency_key limit 1;
 if found then
   if v_existing.telegram_id=p_telegram_id
      and v_existing.transaction_type='purchase'
      and v_existing.metadata->>'item_key'=p_item_key then
     select * into v_wallet from public.game_wallets where telegram_id=p_telegram_id;
     return jsonb_build_object('ok',true,'duplicate',true,'balance',coalesce(v_wallet.balance,0),'item_key',p_item_key);
   end if;
   return jsonb_build_object('error','idempotency_conflict');
 end if;

 select * into v_item from public.game_catalog_items
  where item_key=p_item_key and is_active=true for share;
 if not found then return jsonb_build_object('error','item_unavailable'); end if;
 if v_item.currency_code <> 'GAME' or v_item.price <= 0 then
   return jsonb_build_object('error','invalid_item_price');
 end if;

 insert into public.game_wallets(telegram_id,currency_code,balance,updated_at)
 values(p_telegram_id,'GAME',0,now()) on conflict(telegram_id) do nothing;
 select * into v_wallet from public.game_wallets where telegram_id=p_telegram_id for update;
 if v_wallet.balance < v_item.price then
   return jsonb_build_object('error','insufficient_funds','balance',v_wallet.balance,'price',v_item.price);
 end if;

 update public.game_wallets set balance=balance-v_item.price,updated_at=now()
  where telegram_id=p_telegram_id returning * into v_wallet;
 insert into public.game_ledger(telegram_id,transaction_type,amount,currency_code,reference,idempotency_key,metadata)
 values(p_telegram_id,'purchase',-v_item.price,'GAME',p_item_key,p_idempotency_key,
        jsonb_build_object('item_key',p_item_key,'item_title',v_item.title));
 insert into public.game_player_inventory(telegram_id,item_key,quantity)
 values(p_telegram_id,p_item_key,1)
 on conflict(telegram_id,item_key) do update
  set quantity=public.game_player_inventory.quantity+1,updated_at=now();

 return jsonb_build_object('ok',true,'duplicate',false,'balance',v_wallet.balance,
                           'item_key',p_item_key,'item_title',v_item.title,'price',v_item.price);
end;
$$;

revoke all on function public.game_purchase_item(bigint,text,text) from public, anon, authenticated;
grant execute on function public.game_purchase_item(bigint,text,text) to service_role;
