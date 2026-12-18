-- Several reminders per item: each row keeps the days before it is due (or ends) when
-- the daily job should send a push, e.g. {30,7} for a month and a week before.
-- An empty list turns reminders off for that item. Defaults match what the job did before.

alter table public.warranties        add column remind_offsets int[] not null default '{30,7,1}';
alter table public.documents         add column remind_offsets int[] not null default '{30,7,1,0}';
alter table public.bills             add column remind_offsets int[] not null default '{3,0}';
alter table public.maintenance_tasks add column remind_offsets int[] not null default '{0}';
alter table public.pantry_items      add column remind_offsets int[] not null default '{2,0}';
alter table public.todos             add column remind_offsets int[] not null default '{0}';

-- Documents used one window (remind_days) plus 7 days, 1 day and the day itself.
update public.documents
set remind_offsets = coalesce(
  (select array_agg(distinct x order by x desc) from unnest(array[remind_days, 7, 1, 0]) x where x <= remind_days),
  '{0}'
);

alter table public.warranties        add constraint warranties_remind_offsets_range        check (0 <= all(remind_offsets) and 365 >= all(remind_offsets));
alter table public.documents         add constraint documents_remind_offsets_range         check (0 <= all(remind_offsets) and 365 >= all(remind_offsets));
alter table public.bills             add constraint bills_remind_offsets_range             check (0 <= all(remind_offsets) and 365 >= all(remind_offsets));
alter table public.maintenance_tasks add constraint maintenance_tasks_remind_offsets_range check (0 <= all(remind_offsets) and 365 >= all(remind_offsets));
alter table public.pantry_items      add constraint pantry_items_remind_offsets_range      check (0 <= all(remind_offsets) and 365 >= all(remind_offsets));
alter table public.todos             add constraint todos_remind_offsets_range             check (0 <= all(remind_offsets) and 365 >= all(remind_offsets));

-- The daily job reads pantry items with the service role; this grant was missing.
grant select on public.pantry_items to service_role;
