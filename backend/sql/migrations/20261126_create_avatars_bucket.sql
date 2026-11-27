-- Storage bucket for user profile avatars.
-- Public bucket so avatars resolve via getPublicUrl without signed tokens.
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do update set public = excluded.public;

-- Allow anyone to read avatars (public profile pictures).
-- Uploads are restricted to the service role (backend only).
-- Postgres has no `create policy if not exists`, so drop first to stay re-runnable.
drop policy if exists "Avatar images are publicly readable" on storage.objects;

create policy "Avatar images are publicly readable"
  on storage.objects
  for select
  to anon, authenticated
  using ( bucket_id = 'avatars' );
