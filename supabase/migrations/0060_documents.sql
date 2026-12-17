-- Documents and renewals: car registration (Istimara), insurance, IDs, passports,
-- licences, contracts and the like, with an expiry date and a reminder before it.
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null,
  kind text not null default 'other'
    check (kind in ('car_registration','car_insurance','national_id','iqama','passport','driving_license','health_insurance','contract','other')),
  holder text,                             -- whose it is, e.g. "Abdullah" or the car's plate
  number text,                             -- document or policy number
  issue_date date,
  expiry_date date,                        -- null when it never expires
  remind_days int not null default 30 check (remind_days between 0 and 365),
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.documents (household_id, expiry_date);

-- Photos and PDFs of a document live in the same attachments table and bucket.
alter table public.attachments
  add column document_id uuid references public.documents(id) on delete cascade;
create index on public.attachments (document_id);

alter table public.documents enable row level security;
create policy "household access" on public.documents for all
  using (public.is_member(household_id)) with check (public.is_member(household_id));
grant select, insert, update, delete on public.documents to authenticated;

alter publication supabase_realtime add table public.documents;

-- The daily reminders job reads with the service role. Bills and maintenance were
-- missing this grant too, so their reminders are covered here as well.
grant select on public.documents, public.bills, public.maintenance_tasks to service_role;
