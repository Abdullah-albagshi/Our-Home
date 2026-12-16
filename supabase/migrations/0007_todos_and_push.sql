-- Household to-do list ("fix the AC", "call the plumber") and Web Push
-- notifications for the Home Screen app.

-- To-dos -----------------------------------------------------------------------
create table public.todos (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null,
  notes text,
  due_date date,
  assignee uuid references auth.users(id) on delete set null,   -- null = anyone
  priority smallint not null default 1 check (priority between 0 and 2), -- 0 low, 1 normal, 2 high
  done boolean not null default false,
  done_by uuid references auth.users(id) on delete set null,
  done_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index todos_household_idx on public.todos (household_id, done, due_date);

alter table public.todos enable row level security;
create policy "household access" on public.todos for all
  using (public.is_member(household_id)) with check (public.is_member(household_id));
grant select, insert, update, delete on public.todos to authenticated;

alter publication supabase_realtime add table public.todos;

-- Push subscriptions: one row per device (browser endpoint) --------------------
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth_key text not null,
  user_agent text,
  locale text not null default 'ar',   -- language of the notification text
  -- What this device wants to hear about.
  notify_groceries boolean not null default true,
  notify_todos boolean not null default true,
  notify_warranties boolean not null default true,
  created_at timestamptz not null default now(),
  last_sent_at timestamptz
);
create index push_subscriptions_household_idx on public.push_subscriptions (household_id);

alter table public.push_subscriptions enable row level security;
create policy "own subscriptions read" on public.push_subscriptions for select
  using (user_id = auth.uid());
create policy "own subscriptions create" on public.push_subscriptions for insert
  with check (user_id = auth.uid() and public.is_member(household_id));
create policy "own subscriptions update" on public.push_subscriptions for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own subscriptions delete" on public.push_subscriptions for delete
  using (user_id = auth.uid());
grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- Reminder log, so the daily job never sends the same reminder twice -----------
create table public.reminder_log (
  key text primary key,            -- e.g. 'warranty:<id>:30' or 'todo:<id>:2026-12-17'
  sent_at timestamptz not null default now()
);
alter table public.reminder_log enable row level security;  -- no policies: server only

-- The server (service role key, Vercel only) reads every member's devices and
-- the household data to send notifications.
grant usage on schema public to service_role;
grant select, update, delete on public.push_subscriptions to service_role;
grant select on public.todos, public.warranties, public.members, public.households to service_role;
grant select, insert on public.reminder_log to service_role;

-- Save this device for the signed-in user. Upserts by endpoint, so a phone that
-- signs in with another account moves to that account.
create or replace function public.save_push_subscription(
  p_endpoint text, p_p256dh text, p_auth text, p_user_agent text default null, p_locale text default 'ar'
)
returns uuid language plpgsql security definer set search_path = public as $$
declare h uuid; new_id uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select household_id into h from members where user_id = auth.uid();
  if h is null then raise exception 'no household'; end if;
  insert into push_subscriptions (household_id, user_id, endpoint, p256dh, auth_key, user_agent, locale)
  values (h, auth.uid(), p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300),
          case when p_locale = 'en' then 'en' else 'ar' end)
  on conflict (endpoint) do update
    set household_id = excluded.household_id, user_id = excluded.user_id,
        p256dh = excluded.p256dh, auth_key = excluded.auth_key, user_agent = excluded.user_agent,
        locale = excluded.locale
  returning id into new_id;
  return new_id;
end $$;
revoke all on function public.save_push_subscription(text, text, text, text, text) from public;
grant execute on function public.save_push_subscription(text, text, text, text, text) to authenticated;
