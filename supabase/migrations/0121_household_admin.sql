-- Home admins: each household has at least one admin, who can make other
-- members admins (or not) and remove someone from the home. Removing only ends
-- their membership. Their account (auth user) is never deleted, and they can
-- join again with an invite.

alter table public.members add column role text not null default 'member'
  check (role in ('admin', 'member'));

-- Whoever created each home (its first member) becomes its admin.
update public.members m set role = 'admin'
  from (
    select distinct on (household_id) household_id, user_id
    from public.members
    order by household_id, created_at, user_id
  ) first
 where m.household_id = first.household_id and m.user_id = first.user_id;

create or replace function public.is_admin(h uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where household_id = h and user_id = auth.uid() and role = 'admin');
$$;
grant execute on function public.is_admin(uuid) to authenticated;

-- People can still change their own name and photo, but not their own role.
revoke update on public.members from authenticated;
grant update (display_name, avatar_path) on public.members to authenticated;

-- A new home's creator is its admin.
create or replace function public.create_household(p_name text, p_display_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare h uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into households(name) values (p_name) returning id into h;
  insert into members(household_id, user_id, display_name, role) values (h, auth.uid(), p_display_name, 'admin');
  return h;
end $$;

-- Make a member an admin, or an admin a member. A home always keeps one admin.
-- If a home somehow has no admin left, any member may make themselves one.
create or replace function public.set_member_role(p_user uuid, p_role text)
returns void language plpgsql security definer set search_path = public as $$
declare h uuid;
begin
  if p_role not in ('admin', 'member') then raise exception 'invalid role'; end if;
  select household_id into h from members where user_id = auth.uid();
  if h is null then raise exception 'not in a household'; end if;
  if not is_admin(h) and not (
    p_user = auth.uid() and p_role = 'admin'
    and not exists (select 1 from members where household_id = h and role = 'admin')
  ) then
    raise exception 'only an admin can do this';
  end if;
  if not exists (select 1 from members where household_id = h and user_id = p_user) then
    raise exception 'not a member of this home';
  end if;
  if p_role = 'member' and not exists (
    select 1 from members where household_id = h and role = 'admin' and user_id <> p_user
  ) then
    raise exception 'last admin';
  end if;
  update members set role = p_role where household_id = h and user_id = p_user;
end $$;
revoke all on function public.set_member_role(uuid, text) from public, anon;
grant execute on function public.set_member_role(uuid, text) to authenticated;

-- Remove someone from the home (not yourself). Their devices stop getting the
-- home's notifications and their Shortcuts keys stop working. Shared to-dos
-- that were theirs go back to "anyone"; everything they added stays.
create or replace function public.remove_member(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare h uuid;
begin
  select household_id into h from members where user_id = auth.uid();
  if h is null then raise exception 'not in a household'; end if;
  if not is_admin(h) then raise exception 'only an admin can do this'; end if;
  if p_user = auth.uid() then raise exception 'cannot remove yourself'; end if;
  if not exists (select 1 from members where household_id = h and user_id = p_user) then
    raise exception 'not a member of this home';
  end if;

  delete from push_subscriptions where household_id = h and user_id = p_user;
  delete from api_tokens         where household_id = h and user_id = p_user;
  delete from chat_reads         where household_id = h and user_id = p_user;
  delete from notifications      where household_id = h and user_id = p_user;
  update todos           set assignee = null where household_id = h and assignee = p_user and not is_private;
  update recurring_todos set assignee = null where household_id = h and assignee = p_user and not is_private;
  delete from members where household_id = h and user_id = p_user;
end $$;
revoke all on function public.remove_member(uuid) from public, anon;
grant execute on function public.remove_member(uuid) to authenticated;

-- Only admins can make a new invite code (the old one stops working).
create or replace function public.regenerate_join_code()
returns text language plpgsql security definer set search_path = public as $$
declare h uuid; c text;
begin
  select household_id into h from members where user_id = auth.uid();
  if h is null then raise exception 'not in a household'; end if;
  if not is_admin(h) then raise exception 'only an admin can do this'; end if;
  loop
    c := upper(substr(md5(gen_random_uuid()::text), 1, 6));
    exit when not exists (select 1 from households where join_code = c);
  end loop;
  update households set join_code = c where id = h;
  return c;
end $$;
