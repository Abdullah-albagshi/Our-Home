-- Budgets, bills and subscriptions, home maintenance, and recurring grocery items.

-- Monthly budgets: one per category, plus an overall one (category null).
create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  category text,
  monthly_amount numeric(12,2) not null check (monthly_amount >= 0),
  created_at timestamptz not null default now()
);
create unique index budgets_household_category_key on public.budgets (household_id, coalesce(category, ''));

-- Bills and subscriptions with a repeating due date.
create table public.bills (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  provider text,
  category text,
  amount numeric(12,2),                    -- null when it changes every time (e.g. electricity)
  cycle text not null default 'monthly' check (cycle in ('weekly','monthly','quarterly','yearly','once')),
  next_due date not null,
  last_paid date,
  notes text,
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.bills (household_id, active, next_due);

-- Home maintenance: things that need doing every N days/weeks/months/years.
create table public.maintenance_tasks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null,
  area text,                               -- e.g. Kitchen, Car, AC
  every_count int not null default 3 check (every_count > 0),
  every_unit text not null default 'month' check (every_unit in ('day','week','month','year')),
  last_done date,
  next_due date not null,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.maintenance_tasks (household_id, next_due);

-- Groceries that come back on the list by themselves.
create table public.recurring_groceries (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  quantity numeric,
  every_days int not null default 7 check (every_days > 0),
  next_on date not null default current_date,
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.recurring_groceries (household_id, active, next_on);

-- Puts due recurring items on the grocery list (skipping ones already on it) and
-- schedules their next time. Safe to call often; returns how many were added.
create or replace function public.restock_recurring_groceries()
returns int language plpgsql security definer set search_path = public as $$
declare h uuid; r record; added int := 0;
begin
  select household_id into h from members where user_id = auth.uid();
  if h is null then return 0; end if;
  for r in
    select * from recurring_groceries
    where household_id = h and active and next_on <= current_date
    for update skip locked
  loop
    if not exists (
      select 1 from grocery_items g
      where g.household_id = h and not g.checked and g.archived_at is null
        and lower(trim(g.name)) = lower(trim(r.name))
    ) then
      insert into grocery_items (household_id, name, quantity, added_by)
      values (h, r.name, r.quantity, r.created_by);
      added := added + 1;
    end if;
    update recurring_groceries
      set next_on = current_date + r.every_days
      where id = r.id;
  end loop;
  return added;
end $$;

alter table public.budgets             enable row level security;
alter table public.bills               enable row level security;
alter table public.maintenance_tasks   enable row level security;
alter table public.recurring_groceries enable row level security;

do $$
declare t text;
begin
  foreach t in array array['budgets','bills','maintenance_tasks','recurring_groceries'] loop
    execute format('create policy "household access" on public.%I for all using (public.is_member(household_id)) with check (public.is_member(household_id))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

grant execute on function public.restock_recurring_groceries() to authenticated;

alter publication supabase_realtime add table public.budgets, public.bills, public.maintenance_tasks, public.recurring_groceries;
