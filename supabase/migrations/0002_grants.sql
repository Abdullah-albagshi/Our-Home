-- Newer Supabase projects no longer grant table access to the API roles by
-- default, so signed-in users got "permission denied for table ...".
-- Row level security (0001_init.sql) still decides which rows each user sees.

grant usage on schema public to authenticated;

grant select, update on public.households to authenticated;
grant select, update on public.members to authenticated;
grant select, insert, update, delete
  on public.grocery_items, public.purchases, public.attachments, public.warranties
  to authenticated;

grant execute on function public.is_member(uuid) to authenticated;
grant execute on function public.create_household(text, text) to authenticated;
grant execute on function public.join_household(text, text) to authenticated;
