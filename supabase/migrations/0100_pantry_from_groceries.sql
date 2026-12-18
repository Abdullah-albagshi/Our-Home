-- Ticking a common food as bought puts it in the pantry with a rough expiry date.
-- grocery_item_id links the pantry row to the grocery it came from, so unticking
-- takes it back out and a double tap can't add it twice.
alter table public.pantry_items
  add column grocery_item_id uuid references public.grocery_items(id) on delete set null;

alter table public.pantry_items
  add constraint pantry_items_grocery_item_id_key unique (grocery_item_id);
