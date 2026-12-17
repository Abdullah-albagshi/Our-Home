-- Siri and the Home Screen widget: iPhone Shortcuts and Scriptable call
-- /api/shortcut/grocery with the same personal key as the Apple Pay automation
-- (public.api_tokens). The key is checked here, so the route only needs the anon key.

create or replace function public.token_owner(p_token text)
returns public.api_tokens language plpgsql security definer set search_path = public, extensions as $$
declare tok public.api_tokens%rowtype;
begin
  select * into tok from public.api_tokens
    where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex') and revoked_at is null;
  if not found then raise exception 'invalid token' using errcode = '28000'; end if;
  update public.api_tokens set last_used_at = now() where id = tok.id;
  return tok;
end $$;
revoke all on function public.token_owner(text) from public, anon, authenticated;

-- Adds items to the list. Items already on the list (same name, not bought) are skipped.
create or replace function public.shortcut_add_groceries(
  p_token text,
  p_names text[],
  p_quantities numeric[] default null
)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare
  tok public.api_tokens%rowtype := public.token_owner(p_token);
  n int := coalesce(array_length(p_names, 1), 0);
  nm text;
  added text[] := '{}';
  skipped text[] := '{}';
  who text;
begin
  if n = 0 or n > 30 then raise exception 'nothing to add' using errcode = '22023'; end if;
  for i in 1..n loop
    nm := left(nullif(trim(p_names[i]), ''), 120);
    continue when nm is null;
    if exists (
      select 1 from public.grocery_items g
      where g.household_id = tok.household_id and not g.checked and g.archived_at is null
        and lower(g.name) = lower(nm)
    ) then
      skipped := skipped || nm;
      continue;
    end if;
    insert into public.grocery_items (household_id, name, quantity, added_by)
      values (tok.household_id, nm, p_quantities[i], tok.user_id);
    added := added || nm;
  end loop;

  select display_name into who from public.members
    where user_id = tok.user_id and household_id = tok.household_id;
  return jsonb_build_object(
    'household_id', tok.household_id,
    'user_id', tok.user_id,
    'display_name', who,
    'added', to_jsonb(added),
    'skipped', to_jsonb(skipped)
  );
end $$;

-- What is still to buy, for the widget and "what's on my list".
create or replace function public.shortcut_list_groceries(p_token text)
returns table (name text, quantity numeric, note text, category text, created_at timestamptz)
language plpgsql security definer set search_path = public, extensions as $$
declare tok public.api_tokens%rowtype := public.token_owner(p_token);
begin
  return query
    select g.name, g.quantity, g.note, g.category, g.created_at
    from public.grocery_items g
    where g.household_id = tok.household_id and not g.checked and g.archived_at is null
    order by g.created_at desc
    limit 200;
end $$;

revoke all on function public.shortcut_add_groceries(text, text[], numeric[]) from public;
revoke all on function public.shortcut_list_groceries(text) from public;
grant execute on function public.shortcut_add_groceries(text, text[], numeric[]) to anon, authenticated;
grant execute on function public.shortcut_list_groceries(text) to anon, authenticated;
