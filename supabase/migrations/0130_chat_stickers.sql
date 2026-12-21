-- Chat stickers, like WhatsApp. A sticker message stores which sticker was sent:
-- "b:<id>" for one of the built-in stickers drawn by the app, or the storage path
-- of one of the household's own stickers (receipts bucket, <household_id>/stickers/).
-- The household's own stickers (added from photos, a WhatsApp chat export, or the
-- iPhone share sheet) are shared by everyone in the home.

alter table public.chat_messages
  add column sticker text check (char_length(sticker) <= 300);

alter table public.chat_messages drop constraint chat_message_not_empty;
alter table public.chat_messages add constraint chat_message_not_empty check (
  deleted_at is not null
  or coalesce(char_length(trim(body)), 0) > 0 or image_path is not null or grocery_id is not null
  or todo_id is not null or sticker is not null
);

create table public.chat_stickers (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  image_path text not null check (char_length(image_path) <= 300),
  created_at timestamptz not null default now()
);
create index chat_stickers_household_idx on public.chat_stickers (household_id, created_at desc);

alter table public.chat_stickers enable row level security;
create policy "members read stickers" on public.chat_stickers for select
  using (public.is_member(household_id));
create policy "members add stickers" on public.chat_stickers for insert
  with check (public.is_member(household_id) and created_by = auth.uid());
create policy "members remove stickers" on public.chat_stickers for delete
  using (public.is_member(household_id));
grant select, insert, delete on public.chat_stickers to authenticated;
grant select, insert on public.chat_stickers to service_role;

alter publication supabase_realtime add table public.chat_stickers;

-- Delete for everyone also clears the sticker. The sticker's file stays, since it
-- still belongs to the household's sticker pack.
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
         sticker = null, needs_approval = false, approval = null, approved_by = null, approved_at = null,
         deleted_at = now()
   where id = p_message;
  return old_image;
end $$;
revoke all on function public.delete_chat_message(uuid) from public;
grant execute on function public.delete_chat_message(uuid) to authenticated;

-- The share sheet (/api/shortcut/share) saves stickers with the personal key, as
-- the person who owns the key.
create or replace function public.shortcut_add_stickers(p_token text, p_paths text[])
returns integer language plpgsql security definer set search_path = public, extensions as $$
declare
  tok public.api_tokens%rowtype := public.token_owner(p_token);
  n integer;
begin
  if coalesce(array_length(p_paths, 1), 0) = 0 then raise exception 'nothing to add' using errcode = '22023'; end if;
  if exists (select 1 from unnest(p_paths) p where p not like tok.household_id::text || '/stickers/%') then
    raise exception 'bad sticker path' using errcode = '22023';
  end if;
  insert into public.chat_stickers (household_id, created_by, image_path)
  select tok.household_id, tok.user_id, p from unnest(p_paths) p;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.shortcut_add_stickers(text, text[]) from public;
grant execute on function public.shortcut_add_stickers(text, text[]) to anon, authenticated;
