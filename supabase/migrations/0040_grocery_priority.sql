-- How much a grocery item is needed, same scale as todos.priority:
-- 0 whenever, 1 normal, 2 urgent. (grocery_items.note already exists.)
alter table public.grocery_items
  add column if not exists priority smallint not null default 1 check (priority between 0 and 2);
