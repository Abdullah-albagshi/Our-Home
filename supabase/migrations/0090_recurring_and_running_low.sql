-- Recurring groceries come back on the list by themselves, and pantry items that run
-- out (or run low) go back on the list.

-- Recurring groceries ---------------------------------------------------------------
-- "Today" is the Riyadh day, not the UTC one (the household lives in Riyadh), so an
-- item due Thursday doesn't wait until 3 AM.
alter table public.recurring_groceries
  alter column next_on set default (now() at time zone 'Asia/Riyadh')::date;

-- One household's due items: put each on the grocery list (unless it's already there,
-- not yet bought) and schedule its next time. Returns how many were added.
create or replace function public.restock_household_groceries(h uuid)
returns int language plpgsql security definer set search_path = public as $$
declare r record; added int := 0; today date := (now() at time zone 'Asia/Riyadh')::date;
begin
  for r in
    select * from recurring_groceries
    where household_id = h and active and next_on <= today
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
    -- Keep the same weekday rhythm even if nobody opened the app for a while.
    update recurring_groceries
      set next_on = r.next_on + r.every_days * greatest(1, ceil((today - r.next_on + 1)::numeric / r.every_days)::int)
      where id = r.id;
  end loop;
  return added;
end $$;
revoke all on function public.restock_household_groceries(uuid) from public, anon, authenticated;

-- Called by the app when it opens: restocks the caller's household.
create or replace function public.restock_recurring_groceries()
returns int language plpgsql security definer set search_path = public as $$
declare h uuid;
begin
  select household_id into h from members where user_id = auth.uid();
  if h is null then return 0; end if;
  return restock_household_groceries(h);
end $$;
grant execute on function public.restock_recurring_groceries() to authenticated;

-- Called by the daily job (8 AM Riyadh), so the list is ready before anyone opens the app.
create or replace function public.restock_all_recurring_groceries()
returns int language plpgsql security definer set search_path = public as $$
declare h uuid; added int := 0;
begin
  for h in select distinct household_id from recurring_groceries where active loop
    added := added + restock_household_groceries(h);
  end loop;
  return added;
end $$;
revoke all on function public.restock_all_recurring_groceries() from public, anon, authenticated;
grant execute on function public.restock_all_recurring_groceries() to service_role;

-- Running low ----------------------------------------------------------------------
-- auto_list: when it's used up (or reaches low_at), add it to the grocery list.
-- low_at: the quantity that counts as "running low"; null means only when it's finished.
alter table public.pantry_items
  add column auto_list boolean not null default true,
  add column low_at numeric check (low_at is null or low_at >= 0);
