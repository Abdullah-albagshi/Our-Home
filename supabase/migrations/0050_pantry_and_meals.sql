-- Pantry (what's in the fridge, freezer and cupboard, with expiry dates) and a weekly meal planner.

create table public.pantry_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  quantity numeric check (quantity is null or quantity >= 0),
  unit text,
  location text not null default 'fridge' check (location in ('fridge','freezer','cupboard')),
  expires_on date,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.pantry_items (household_id, expires_on);

-- The household's own dishes. Built-in dishes (kabsa, jareesh…) live in the app code.
-- ingredients: [{ "name": "Rice", "quantity": 1 }]
create table public.meals (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  emoji text,
  ingredients jsonb not null default '[]'::jsonb,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.meals (household_id, name);

-- What's planned for each day. dish_key names a built-in dish, meal_id one of the household's own.
create table public.meal_plan (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  day date not null,
  slot text not null default 'lunch' check (slot in ('breakfast','lunch','dinner')),
  dish_key text,
  meal_id uuid references public.meals(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (dish_key is not null or meal_id is not null)
);
create index on public.meal_plan (household_id, day);

alter table public.pantry_items enable row level security;
alter table public.meals        enable row level security;
alter table public.meal_plan    enable row level security;

do $$
declare t text;
begin
  foreach t in array array['pantry_items','meals','meal_plan'] loop
    execute format('create policy "household access" on public.%I for all using (public.is_member(household_id)) with check (public.is_member(household_id))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

alter publication supabase_realtime add table public.pantry_items, public.meals, public.meal_plan;
