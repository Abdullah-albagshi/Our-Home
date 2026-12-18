-- Share to the app from any iPhone app: the share-sheet script calls /api/shortcut/share
-- with the same personal key as Siri and Apple Pay (public.api_tokens, checked by token_owner).
-- Groceries reuse shortcut_add_groceries; these add to-dos and documents.

-- Who the key belongs to, so the route can put a shared photo in the household's folder
-- before it creates the document.
create or replace function public.shortcut_household(p_token text)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare tok public.api_tokens%rowtype := public.token_owner(p_token);
begin
  return tok.household_id;
end $$;

create or replace function public.shortcut_add_todo(p_token text, p_title text, p_notes text default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare
  tok public.api_tokens%rowtype := public.token_owner(p_token);
  v_title text := left(nullif(trim(coalesce(p_title, '')), ''), 200);
  new_id uuid;
  who text;
begin
  if v_title is null then raise exception 'nothing to add' using errcode = '22023'; end if;
  insert into public.todos (household_id, title, notes, created_by)
    values (tok.household_id, v_title, left(nullif(trim(coalesce(p_notes, '')), ''), 4000), tok.user_id)
    returning id into new_id;
  select display_name into who from public.members where user_id = tok.user_id and household_id = tok.household_id;
  return jsonb_build_object('id', new_id, 'household_id', tok.household_id, 'user_id', tok.user_id, 'display_name', who, 'title', v_title);
end $$;

-- A document of kind "other" with no expiry yet; the photos or PDFs were already uploaded
-- under "<household_id>/documents/..." and are linked here. Expiry and type are set in the app.
create or replace function public.shortcut_add_document(
  p_token text,
  p_title text,
  p_notes text default null,
  p_paths text[] default '{}',
  p_file_names text[] default '{}',
  p_mime_types text[] default '{}'
)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare
  tok public.api_tokens%rowtype := public.token_owner(p_token);
  v_title text := left(nullif(trim(coalesce(p_title, '')), ''), 200);
  n int := coalesce(array_length(p_paths, 1), 0);
  new_id uuid;
begin
  if v_title is null then raise exception 'nothing to add' using errcode = '22023'; end if;
  if n > 10 then raise exception 'too many files' using errcode = '22023'; end if;
  for i in 1..n loop
    if p_paths[i] not like tok.household_id::text || '/documents/%' then
      raise exception 'file is outside the household folder' using errcode = '42501';
    end if;
  end loop;

  insert into public.documents (household_id, title, kind, notes, created_by)
    values (tok.household_id, v_title, 'other', left(nullif(trim(coalesce(p_notes, '')), ''), 4000), tok.user_id)
    returning id into new_id;
  for i in 1..n loop
    insert into public.attachments (household_id, document_id, storage_path, file_name, mime_type, created_by)
      values (tok.household_id, new_id, p_paths[i], p_file_names[i], p_mime_types[i], tok.user_id);
  end loop;
  return jsonb_build_object('id', new_id, 'household_id', tok.household_id, 'title', v_title, 'files', n);
end $$;

revoke all on function public.shortcut_household(text) from public;
revoke all on function public.shortcut_add_todo(text, text, text) from public;
revoke all on function public.shortcut_add_document(text, text, text, text[], text[], text[]) from public;
grant execute on function public.shortcut_household(text) to anon, authenticated;
grant execute on function public.shortcut_add_todo(text, text, text) to anon, authenticated;
grant execute on function public.shortcut_add_document(text, text, text, text[], text[], text[]) to anon, authenticated;
