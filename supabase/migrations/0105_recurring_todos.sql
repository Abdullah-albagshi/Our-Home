-- Repeating to-dos ("water the plants every 3 days", "change the AC filter every 3
-- months"), the same way repeating groceries work: each rule puts a to-do on the list
-- on its day (due that day), unless an open one with the same title is already there.

create table public.recurring_todos (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null,
  notes text,
  assignee uuid references auth.users(id) on delete set null,   -- null = anyone
  priority smallint not null default 1 check (priority between 0 and 2),
  every_days int not null default 7 check (every_days between 1 and 365),
  -- The next due day, in Riyadh time.
  next_on date not null default (now() at time zone 'Asia/Riyadh')::date,
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.recurring_todos (household_id, active, next_on);

alter table public.recurring_todos enable row level security;
create policy "household access" on public.recurring_todos for all
  using (public.is_member(household_id)) with check (public.is_member(household_id));
grant select, insert, update, delete on public.recurring_todos to authenticated;
alter publication supabase_realtime add table public.recurring_todos;

-- One household's due rules: add each as a to-do and schedule its next time.
-- Returns how many to-dos were added.
create or replace function public.restock_household_todos(h uuid)
returns int language plpgsql security definer set search_path = public as $$
declare r record; added int := 0; today date := (now() at time zone 'Asia/Riyadh')::date;
begin
  for r in
    select * from recurring_todos
    where household_id = h and active and next_on <= today
    for update skip locked
  loop
    if not exists (
      select 1 from todos t
      where t.household_id = h and not t.done
        and lower(trim(t.title)) = lower(trim(r.title))
    ) then
      insert into todos (household_id, title, notes, due_date, assignee, priority, created_by)
      values (h, r.title, r.notes, r.next_on, r.assignee, r.priority, r.created_by);
      added := added + 1;
    end if;
    -- Keep the same rhythm even if nobody opened the app for a while.
    update recurring_todos
      set next_on = r.next_on + r.every_days * greatest(1, ceil((today - r.next_on + 1)::numeric / r.every_days)::int)
      where id = r.id;
  end loop;
  return added;
end $$;
revoke all on function public.restock_household_todos(uuid) from public, anon, authenticated;

-- Called by the app when it opens: the caller's household.
create or replace function public.restock_recurring_todos()
returns int language plpgsql security definer set search_path = public as $$
declare h uuid;
begin
  select household_id into h from members where user_id = auth.uid();
  if h is null then return 0; end if;
  return restock_household_todos(h);
end $$;
revoke all on function public.restock_recurring_todos() from public, anon;
grant execute on function public.restock_recurring_todos() to authenticated;

-- Called by the daily job (8 AM Riyadh), before reminders go out.
create or replace function public.restock_all_recurring_todos()
returns int language plpgsql security definer set search_path = public as $$
declare h uuid; added int := 0;
begin
  for h in select distinct household_id from recurring_todos where active loop
    added := added + restock_household_todos(h);
  end loop;
  return added;
end $$;
revoke all on function public.restock_all_recurring_todos() from public, anon, authenticated;
grant execute on function public.restock_all_recurring_todos() to service_role;
