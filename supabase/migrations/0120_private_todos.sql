-- Personal to-dos: a to-do (or repeating to-do) marked private is seen only by
-- the person who made it. The rule lives in RLS, so the rest of the household
-- can't read it even through the API. The server (service_role) skips private
-- to-dos for everyone but their owner when it sends reminders and icon badges.

alter table public.todos           add column is_private boolean not null default false;
alter table public.recurring_todos add column is_private boolean not null default false;

-- A private to-do can only be assigned to its owner.
alter table public.todos add constraint todos_private_owner
  check (not is_private or assignee is null or assignee = created_by);
alter table public.recurring_todos add constraint recurring_todos_private_owner
  check (not is_private or assignee is null or assignee = created_by);

-- Shared rows: every member, as before. Private rows: only their owner.
drop policy "household access" on public.todos;
create policy "household access" on public.todos for all
  using (public.is_member(household_id) and (not is_private or created_by = auth.uid()))
  with check (public.is_member(household_id) and (not is_private or created_by = auth.uid()));

drop policy "household access" on public.recurring_todos;
create policy "household access" on public.recurring_todos for all
  using (public.is_member(household_id) and (not is_private or created_by = auth.uid()))
  with check (public.is_member(household_id) and (not is_private or created_by = auth.uid()));

create index todos_private_owner_idx on public.todos (created_by) where is_private;

-- Repeating to-dos keep their privacy, and an open private to-do only blocks
-- the same person's private rule (and a shared one only a shared rule).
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
        and t.is_private = r.is_private
        and (not r.is_private or t.created_by = r.created_by)
    ) then
      insert into todos (household_id, title, notes, due_date, assignee, priority, created_by, is_private)
      values (h, r.title, r.notes, r.next_on, r.assignee, r.priority, r.created_by, r.is_private);
      added := added + 1;
    end if;
    update recurring_todos
      set next_on = r.next_on + r.every_days * greatest(1, ceil((today - r.next_on + 1)::numeric / r.every_days)::int)
      where id = r.id;
  end loop;
  return added;
end $$;
revoke all on function public.restock_household_todos(uuid) from public, anon, authenticated;
