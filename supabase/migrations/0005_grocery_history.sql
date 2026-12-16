-- "Clear bought items" now archives instead of deleting, so bought groceries
-- stay in the History page.
alter table public.grocery_items add column archived_at timestamptz;
create index grocery_items_household_archived_idx on public.grocery_items (household_id, archived_at);
