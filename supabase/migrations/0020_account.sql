-- Profiles and invites: a photo per member, and a way to get a new join code.

alter table public.members add column avatar_path text;  -- in the receipts bucket, under <household_id>/avatars/

-- A new join code for the caller's household (the old one stops working).
create or replace function public.regenerate_join_code()
returns text language plpgsql security definer set search_path = public as $$
declare h uuid; c text;
begin
  select household_id into h from members where user_id = auth.uid();
  if h is null then raise exception 'not in a household'; end if;
  loop
    c := upper(substr(md5(gen_random_uuid()::text), 1, 6));
    exit when not exists (select 1 from households where join_code = c);
  end loop;
  update households set join_code = c where id = h;
  return c;
end $$;

grant execute on function public.regenerate_join_code() to authenticated;

-- Members list updates live when someone joins or changes their photo.
alter publication supabase_realtime add table public.members;

-- Avatars are replaced in place.
create policy "household files update" on storage.objects for update
  using (bucket_id = 'receipts' and public.is_member(((storage.foldername(name))[1])::uuid))
  with check (bucket_id = 'receipts' and public.is_member(((storage.foldername(name))[1])::uuid));
