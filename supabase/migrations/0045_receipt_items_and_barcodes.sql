-- Receipt scanning and barcode scanning.

-- Line items on a purchase, filled in from a scanned receipt (or typed by hand).
create table public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  purchase_id uuid not null references public.purchases(id) on delete cascade,
  position int not null default 0,
  name text not null,
  quantity numeric,
  unit_price numeric(12,2),
  total numeric(12,2),
  created_at timestamptz not null default now()
);
create index on public.purchase_items (purchase_id, position);
create index on public.purchase_items (household_id, name);

-- Barcodes the household has scanned, so the same product is named the same way next time.
create table public.product_barcodes (
  household_id uuid not null references public.households(id) on delete cascade,
  barcode text not null,
  name text not null,
  brand text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (household_id, barcode)
);

alter table public.purchase_items enable row level security;
alter table public.product_barcodes enable row level security;

create policy "household access" on public.purchase_items for all
  using (public.is_member(household_id)) with check (public.is_member(household_id));
create policy "household access" on public.product_barcodes for all
  using (public.is_member(household_id)) with check (public.is_member(household_id));

grant select, insert, update, delete on public.purchase_items, public.product_barcodes to authenticated;
