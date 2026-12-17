-- Optional brand and photo per grocery item ("water" -> a specific brand and its picture).
-- Photos live in the private receipts bucket under <household_id>/groceries/, which the
-- existing household storage policies already cover. A new item with the same name
-- reuses the last brand and photo, so several rows can share one photo file.
alter table public.grocery_items
  add column if not exists brand text,
  add column if not exists photo_path text;
