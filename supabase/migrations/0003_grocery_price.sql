-- What was paid for a grocery item, entered after it is bought.
alter table public.grocery_items
  add column price numeric(12, 2) check (price >= 0);
