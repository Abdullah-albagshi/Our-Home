-- The day each home's spending month starts, e.g. its salary day. Budgets, the monthly
-- report, the money calendar and history all count from it. 29-31 use the last day of
-- shorter months. Any member can change it, like the home's name.
alter table public.households
  add column if not exists month_start_day smallint not null default 1
  check (month_start_day between 1 and 31);
