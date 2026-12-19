-- Notifications center: every notification a person gets (reminders, chat,
-- groceries, to-dos) is kept here, one row per person, so the bell in the app
-- shows the same history on all of their devices, even with push turned off.
-- Rows are written by the server (service_role) when it sends a push.

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  -- groceries, todos, warranties, home, chat, test (same names as the push switches)
  kind text not null,
  -- Text in both languages, so it follows the app's language when shown.
  title_ar text not null,
  body_ar text not null default '',
  title_en text not null,
  body_en text not null default '',
  -- Page to open when tapped.
  url text not null default '/home',
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

alter table public.notifications enable row level security;
create policy "own notifications read" on public.notifications for select
  using (user_id = auth.uid());
create policy "own notifications update" on public.notifications for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own notifications delete" on public.notifications for delete
  using (user_id = auth.uid());
grant select, delete on public.notifications to authenticated;
-- People can only mark their own as read or unread.
grant update (read_at) on public.notifications to authenticated;

grant select, insert, delete on public.notifications to service_role;

-- Reading the chat clears its notifications too.
create or replace function public.read_chat_notifications() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update notifications
     set read_at = now()
   where user_id = new.user_id
     and household_id = new.household_id
     and kind = 'chat'
     and read_at is null
     and created_at <= new.last_read_at;
  return new;
end $$;
create trigger chat_reads_clear_notifications
  after insert or update of last_read_at on public.chat_reads
  for each row execute function public.read_chat_notifications();

-- A chat notification takes the message's time; if it was already read by the
-- time the server records it (the chat was open), it starts out read.
create or replace function public.chat_notification_already_read() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'chat' and new.read_at is null and exists (
    select 1 from chat_reads r
     where r.user_id = new.user_id and r.household_id = new.household_id and r.last_read_at >= new.created_at
  ) then
    new.read_at := now();
  end if;
  return new;
end $$;
create trigger notifications_chat_already_read
  before insert on public.notifications
  for each row execute function public.chat_notification_already_read();

alter publication supabase_realtime add table public.notifications;
