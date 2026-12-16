-- Newer Supabase projects no longer grant the API roles access to new tables
-- automatically. Row level security (0001) still decides which rows each user sees;
-- these grants only let signed-in users reach the tables at all.

grant usage on schema public to authenticated;

grant select, insert, update, delete on
  public.households,
  public.members,
  public.grocery_items,
  public.purchases,
  public.attachments,
  public.warranties
to authenticated;

grant execute on function
  public.is_member(uuid),
  public.create_household(text, text),
  public.join_household(text, text)
to authenticated;

-- Signed-out visitors get nothing.
revoke all on
  public.households, public.members, public.grocery_items,
  public.purchases, public.attachments, public.warranties
from anon;
revoke execute on function public.create_household(text, text), public.join_household(text, text) from anon, public;
