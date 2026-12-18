-- Edit and delete chat messages, like other messaging apps: editing your own
-- message marks it "edited"; "delete for everyone" leaves a "This message was
-- deleted" placeholder in place of its contents.

alter table public.chat_messages
  add column edited_at timestamptz,
  add column deleted_at timestamptz;

alter table public.chat_messages drop constraint chat_message_not_empty;
alter table public.chat_messages add constraint chat_message_not_empty check (
  deleted_at is not null
  or coalesce(char_length(trim(body)), 0) > 0 or image_path is not null or grocery_id is not null or todo_id is not null
);

create or replace function public.edit_chat_message(p_message uuid, p_body text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if char_length(coalesce(p_body, '')) > 4000 then raise exception 'too long'; end if;
  update chat_messages
     set body = nullif(trim(p_body), ''), edited_at = now()
   where id = p_message and sender = auth.uid() and deleted_at is null;
  if not found then raise exception 'cannot edit this message'; end if;
end $$;
revoke all on function public.edit_chat_message(uuid, text) from public;
grant execute on function public.edit_chat_message(uuid, text) to authenticated;

-- Clears the contents and keeps the row, so the other phone shows the placeholder.
-- Returns the photo path so the app can remove the file from storage.
create or replace function public.delete_chat_message(p_message uuid)
returns text language plpgsql security definer set search_path = public as $$
declare old_image text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select image_path into old_image from chat_messages
   where id = p_message and sender = auth.uid() and deleted_at is null;
  if not found then raise exception 'cannot delete this message'; end if;
  update chat_messages
     set body = null, image_path = null, grocery_id = null, todo_id = null, ref_label = null,
         needs_approval = false, approval = null, approved_by = null, approved_at = null,
         deleted_at = now()
   where id = p_message;
  return old_image;
end $$;
revoke all on function public.delete_chat_message(uuid) from public;
grant execute on function public.delete_chat_message(uuid) to authenticated;
