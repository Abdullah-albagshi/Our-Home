-- Home app schema: one household shared by its members (e.g. two spouses).
-- Run this once in the Supabase SQL editor (or with `supabase db push`).

create extension if not exists pgcrypto;

-- Households ---------------------------------------------------------------
create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  join_code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 6)),
  currency text not null default 'SAR',
  created_at timestamptz not null default now()
);

create table public.members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  created_at timestamptz not null default now(),
  primary key (household_id, user_id),
  unique (user_id) -- a user belongs to one household
);

-- Helper used by every RLS policy.
create or replace function public.is_member(h uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where household_id = h and user_id = auth.uid());
$$;

-- Create a household and join it as the first member.
create or replace function public.create_household(p_name text, p_display_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare h uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into households(name) values (p_name) returning id into h;
  insert into members(household_id, user_id, display_name) values (h, auth.uid(), p_display_name);
  return h;
end $$;

-- Join an existing household with its code.
create or replace function public.join_household(p_code text, p_display_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare h uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select id into h from households where join_code = upper(trim(p_code));
  if h is null then raise exception 'invalid code'; end if;
  insert into members(household_id, user_id, display_name) values (h, auth.uid(), p_display_name);
  return h;
end $$;

-- Grocery list -------------------------------------------------------------
create table public.grocery_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,              -- any language (Arabic or English)
  quantity numeric,
  unit text,
  category text,
  note text,
  checked boolean not null default false,
  added_by uuid references auth.users(id) on delete set null,
  checked_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  checked_at timestamptz
);
create index on public.grocery_items (household_id, checked, created_at desc);

-- Purchases ----------------------------------------------------------------
create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null,
  store text,
  purchased_on date not null default current_date,
  amount numeric(12,2) not null default 0,
  currency text not null default 'SAR',
  category text,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.purchases (household_id, purchased_on desc);

-- Receipt / document files (stored in the "receipts" bucket).
create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  purchase_id uuid references public.purchases(id) on delete cascade,
  warranty_id uuid,
  storage_path text not null,
  file_name text,
  mime_type text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Warranties ---------------------------------------------------------------
create table public.warranties (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  purchase_id uuid references public.purchases(id) on delete set null,
  product text not null,
  brand text,
  serial_number text,
  start_date date not null,
  duration_months int,             -- 12, 24, … ; null when a custom end date is used
  end_date date not null,          -- always stored, so reminders/queries are simple
  provider text,                   -- shop or manufacturer
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.warranties (household_id, end_date);
alter table public.attachments
  add constraint attachments_warranty_fk foreign key (warranty_id) references public.warranties(id) on delete cascade;

-- Row level security -------------------------------------------------------
alter table public.households    enable row level security;
alter table public.members       enable row level security;
alter table public.grocery_items enable row level security;
alter table public.purchases     enable row level security;
alter table public.attachments   enable row level security;
alter table public.warranties    enable row level security;

create policy "members read household" on public.households for select using (public.is_member(id));
create policy "members update household" on public.households for update using (public.is_member(id));
create policy "members read members" on public.members for select using (public.is_member(household_id));
create policy "update own member row" on public.members for update using (user_id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['grocery_items','purchases','attachments','warranties'] loop
    execute format('create policy "household access" on public.%I for all using (public.is_member(household_id)) with check (public.is_member(household_id))', t);
  end loop;
end $$;

-- Live sync ----------------------------------------------------------------
alter publication supabase_realtime add table public.grocery_items, public.purchases, public.warranties;

-- Storage: private bucket, files live under "<household_id>/..." -------------
insert into storage.buckets (id, name, public) values ('receipts', 'receipts', false)
  on conflict (id) do nothing;

create policy "household files read" on storage.objects for select
  using (bucket_id = 'receipts' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "household files write" on storage.objects for insert
  with check (bucket_id = 'receipts' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "household files delete" on storage.objects for delete
  using (bucket_id = 'receipts' and public.is_member(((storage.foldername(name))[1])::uuid));
