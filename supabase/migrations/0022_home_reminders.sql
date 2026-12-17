-- Push reminders for bills and home maintenance, with their own on/off switch.
alter table public.push_subscriptions add column notify_home boolean not null default true;
