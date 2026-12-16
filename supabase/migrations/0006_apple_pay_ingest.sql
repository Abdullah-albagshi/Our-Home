-- Apple Pay auto-log: an iPhone Shortcuts automation (Wallet "Transaction"
-- trigger) posts each payment to /api/shortcut/purchase with a personal key.
-- Also adds an optional location to purchases.

create extension if not exists pgcrypto with schema extensions;

-- Personal keys for the Shortcut. Only the SHA-256 hash is stored; the key itself
-- is shown once in Settings.
create table public.api_tokens (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'iPhone',
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
create index on public.api_tokens (user_id);

alter table public.api_tokens enable row level security;
create policy "own tokens read" on public.api_tokens for select
  using (user_id = auth.uid());
create policy "own tokens create" on public.api_tokens for insert
  with check (user_id = auth.uid() and public.is_member(household_id));
create policy "own tokens update" on public.api_tokens for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update on public.api_tokens to authenticated;

-- Purchases: where they came from, a dedup key for automatic ones, and location.
alter table public.purchases
  add column source text not null default 'manual',
  add column external_ref text,
  add column location_name text,
  add column latitude double precision,
  add column longitude double precision,
  add constraint purchases_household_external_ref_key unique (household_id, external_ref);

-- "SAR 1,234.50", "‏١٬٢٣٤٫٥٠ ر.س", "23,50 ﷼" → 1234.50 / 23.50. Null when no number is found.
create or replace function public.parse_amount(p text)
returns numeric language plpgsql immutable set search_path = public as $$
declare s text;
begin
  if p is null then return null; end if;
  s := translate(p, '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789');
  s := replace(replace(s, '٫', '.'), '٬', ',');
  s := regexp_replace(s, '[^0-9.,]', '', 'g');
  s := regexp_replace(s, '^[.,]+|[.,]+$', '', 'g');  -- dots left over from 'ر.س'
  if s = '' then return null; end if;
  if position('.' in s) > 0 then
    s := replace(s, ',', '');                      -- 1,234.50
  elsif s ~ ',[0-9]{1,2}$' then
    s := regexp_replace(replace(s, '.', ''), ',([0-9]{1,2})$', '.\1');  -- 23,50
    s := replace(s, ',', '');
  else
    s := replace(s, ',', '');                      -- 1,234
  end if;
  if s !~ '^[0-9]+(\.[0-9]+)?$' then return null; end if;
  return round(s::numeric, 2);
end $$;

-- Guess a category from the merchant name.
create or replace function public.merchant_category(p_merchant text)
returns text language sql immutable set search_path = public as $$
  select case
    when m ~ '(panda|danube|tamimi|othaim|lulu|carrefour|nesto|manuel|farm superstore|بنده|الدانوب|التميمي|العثيم|لولو|كارفور)' then 'Groceries'
    when m ~ '(jarir|extra|virgin megastore|جرير|اكسترا)' then 'Electronics'
    when m ~ '(starbucks|barns|dunkin|mcdonald|kudu|albaik|al baik|hungerstation|jahez|keeta|ستاربكس|بارنز|كودو|البيك|هنقرستيشن|جاهز|كيتا)' then 'Food'
    when m ~ '(aldrees|sasco|petromin|adnoc|الدريس|ساسكو|بترومين)' then 'Fuel'
    when m ~ '(nahdi|dawaa|النهدي|الدواء)' then 'Pharmacy'
    else null
  end
  from (select lower(coalesce(p_merchant, '')) as m) x;
$$;

-- Called by the Shortcut endpoint with the anon key: the personal key is the auth.
create or replace function public.ingest_purchase(
  p_token text,
  p_amount text,
  p_merchant text,
  p_card text default null,
  p_occurred_at timestamptz default now(),
  p_location text default null,
  p_lat double precision default null,
  p_lng double precision default null
)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare
  tok public.api_tokens%rowtype;
  amt numeric;
  merchant text := nullif(trim(coalesce(p_merchant, '')), '');
  v_at timestamptz := coalesce(p_occurred_at, now());
  ref text;
  new_id uuid;
begin
  select * into tok from public.api_tokens
    where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex') and revoked_at is null;
  if not found then raise exception 'invalid token' using errcode = '28000'; end if;

  amt := public.parse_amount(p_amount);
  if amt is null then raise exception 'could not read the amount: %', p_amount using errcode = '22023'; end if;

  -- Same key, amount and merchant within the same minute = the same payment sent twice.
  ref := md5(tok.id::text || '|' || amt::text || '|' || coalesce(merchant, '') || '|' || to_char(date_trunc('minute', v_at), 'YYYY-MM-DD"T"HH24:MI'));

  insert into public.purchases (
    household_id, title, store, purchased_on, amount, currency, category, notes,
    created_by, source, external_ref, location_name, latitude, longitude
  )
  select
    tok.household_id, coalesce(merchant, 'Apple Pay'), merchant,
    (v_at at time zone 'Asia/Riyadh')::date, amt, h.currency, public.merchant_category(merchant),
    case when nullif(trim(coalesce(p_card, '')), '') is not null then 'Apple Pay · ' || trim(p_card) end,
    tok.user_id, 'apple_pay', ref, nullif(trim(coalesce(p_location, '')), ''), p_lat, p_lng
  from public.households h where h.id = tok.household_id
  on conflict (household_id, external_ref) do nothing
  returning id into new_id;

  if new_id is null then
    select id into new_id from public.purchases where household_id = tok.household_id and external_ref = ref;
  end if;

  update public.api_tokens set last_used_at = now() where id = tok.id;
  return new_id;
end $$;

revoke all on function public.ingest_purchase(text, text, text, text, timestamptz, text, double precision, double precision) from public;
grant execute on function public.ingest_purchase(text, text, text, text, timestamptz, text, double precision, double precision) to anon, authenticated;
grant execute on function public.parse_amount(text) to authenticated;
grant execute on function public.merchant_category(text) to authenticated;
