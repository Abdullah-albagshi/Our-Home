-- Attention calls in the household chat: a call only rings the other person's
-- phone (no voice or video). Each call is a chat message, so it stays in the
-- conversation as answered, "later" or missed.

alter table public.chat_messages
  add column call_status text check (call_status in ('ringing', 'answered', 'declined', 'missed'));

alter table public.chat_messages drop constraint chat_message_not_empty;
alter table public.chat_messages add constraint chat_message_not_empty check (
  deleted_at is not null
  or coalesce(char_length(trim(body)), 0) > 0 or image_path is not null or grocery_id is not null
  or todo_id is not null or sticker is not null or call_status is not null
);

-- A call always starts out ringing; only end_chat_call moves it on.
drop policy "members send chat" on public.chat_messages;
create policy "members send chat" on public.chat_messages for insert
  with check (
    public.is_member(household_id) and sender = auth.uid() and approval is null
    and (call_status is null or call_status = 'ringing')
  );

-- Ends a ringing call and returns how it ended. The caller can only hang up
-- (missed); anyone else in the home answers or says "later". The first one wins,
-- and a call older than a minute counts as missed whatever is asked.
create or replace function public.end_chat_call(p_message uuid, p_result text)
returns text language plpgsql security definer set search_path = public as $$
declare
  m public.chat_messages%rowtype;
  result text := p_result;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into m from chat_messages
   where id = p_message and call_status is not null and is_member(household_id)
   for update;
  if not found then raise exception 'call not found'; end if;
  if m.call_status <> 'ringing' then return m.call_status; end if;
  if m.created_at < now() - interval '60 seconds' then
    result := 'missed';
  elsif m.sender = auth.uid() then
    if p_result is distinct from 'missed' then raise exception 'cannot answer your own call'; end if;
  elsif p_result is null or p_result not in ('answered', 'declined') then
    raise exception 'bad result';
  end if;
  update chat_messages set call_status = result where id = p_message;
  return result;
end $$;
revoke all on function public.end_chat_call(uuid, text) from public;
grant execute on function public.end_chat_call(uuid, text) to authenticated;
