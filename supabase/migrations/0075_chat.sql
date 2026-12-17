-- Household chat: messages between members, with optional photo, a linked
-- grocery item or to-do, and an "is this OK?" approval. Typing and online
-- status go over Realtime broadcast/presence and are never stored.

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  sender uuid references auth.users(id) on delete set null,
  body text check (char_length(body) <= 4000),
  image_path text,                                   -- receipts bucket, under <household_id>/chat/
  grocery_id uuid references public.grocery_items(id) on delete set null,
  todo_id uuid references public.todos(id) on delete set null,
  -- Snapshot of the linked item's name, so the message still reads well after it is deleted.
  ref_label text check (char_length(ref_label) <= 200),
  needs_approval boolean not null default false,
  approval text check (approval in ('approved', 'rejected')),
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  constraint chat_message_not_empty check (
    coalesce(char_length(trim(body)), 0) > 0 or image_path is not null or grocery_id is not null or todo_id is not null
  )
);
create index chat_messages_household_idx on public.chat_messages (household_id, created_at desc);

alter table public.chat_messages enable row level security;
create policy "members read chat" on public.chat_messages for select
  using (public.is_member(household_id));
create policy "members send chat" on public.chat_messages for insert
  with check (public.is_member(household_id) and sender = auth.uid() and approval is null);
create policy "senders delete own chat" on public.chat_messages for delete
  using (sender = auth.uid());
grant select, insert, delete on public.chat_messages to authenticated;

-- Approve or reject a photo/message someone else asked about. Only the
-- approval columns change, and only by another member of the household.
create or replace function public.answer_chat_approval(p_message uuid, p_verdict text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_verdict not in ('approved', 'rejected') then raise exception 'bad verdict'; end if;
  update chat_messages
     set approval = p_verdict, approved_by = auth.uid(), approved_at = now()
   where id = p_message
     and needs_approval
     and is_member(household_id)
     and sender is distinct from auth.uid();
  if not found then raise exception 'cannot answer this message'; end if;
end $$;
revoke all on function public.answer_chat_approval(uuid, text) from public;
grant execute on function public.answer_chat_approval(uuid, text) to authenticated;

-- How far each member has read, for "Seen" and the unread count.
create table public.chat_reads (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (household_id, user_id)
);
alter table public.chat_reads enable row level security;
create policy "members read chat reads" on public.chat_reads for select
  using (public.is_member(household_id));
create policy "own chat read insert" on public.chat_reads for insert
  with check (user_id = auth.uid() and public.is_member(household_id));
create policy "own chat read update" on public.chat_reads for update
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_member(household_id));
grant select, insert, update on public.chat_reads to authenticated;

alter publication supabase_realtime add table public.chat_messages;
alter publication supabase_realtime add table public.chat_reads;

-- Push: a per-device switch, and server access to build the notification and badge count.
alter table public.push_subscriptions add column notify_chat boolean not null default true;
grant select on public.chat_messages, public.chat_reads to service_role;
