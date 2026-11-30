-- ============================================================
-- USER ROLES + ORGANIZER PROFILES
-- ============================================================
-- Adds multi-role support so one user can be both a student and
-- an organizer. user_roles is the source of truth for role-based
-- access control; users.role is kept for backward compatibility.
--
-- Run this file in the Supabase SQL editor. Idempotent.

-- ------------------------------------------------------------
-- 1. Expand users.role check constraint
-- ------------------------------------------------------------
do $$
begin
  if exists (
    select 1 from pg_constraint
    where conname = 'users_role_check'
      and conrelid = 'public.users'::regclass
  ) then
    alter table public.users
      drop constraint users_role_check;
  end if;

  alter table public.users
    add constraint users_role_check
    check (role in ('user', 'student', 'organizer', 'admin'));
end
$$;

-- ------------------------------------------------------------
-- 2. user_roles — many roles per user
-- ------------------------------------------------------------
create table if not exists public.user_roles (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references public.users (id) on delete cascade,
  role      text not null check (role in ('student', 'organizer', 'admin')),
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

alter table public.user_roles enable row level security;

create index if not exists idx_user_roles_user_id
  on public.user_roles (user_id);
create index if not exists idx_user_roles_role
  on public.user_roles (role);

-- ------------------------------------------------------------
-- 3. organizer_profiles — organizer-specific details
-- ------------------------------------------------------------
create table if not exists public.organizer_profiles (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.users (id) on delete cascade,
  organization_name text not null default '',
  designation       text not null default '',
  organizer_type    text not null default 'other'
                    check (organizer_type in (
                      'college_university',
                      'student_developer_club',
                      'company',
                      'event_organization',
                      'independent_organizer',
                      'other'
                    )),
  contact_email     text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (user_id)
);

alter table public.organizer_profiles enable row level security;

create index if not exists idx_organizer_profiles_user_id
  on public.organizer_profiles (user_id);

-- ------------------------------------------------------------
-- 4. updated_at trigger for organizer_profiles
-- ------------------------------------------------------------
drop trigger if exists update_organizer_profile_timestamp on public.organizer_profiles;
create trigger update_organizer_profile_timestamp
  before update on public.organizer_profiles
  for each row execute function public.update_updated_at();

-- ------------------------------------------------------------
-- 5. Backfill roles for existing users
-- ------------------------------------------------------------
-- Every existing user gets 'student' (they can participate).
-- Users whose users.role is 'admin' also get 'admin'.
-- Users whose users.role is 'organizer' also get 'organizer'.
insert into public.user_roles (user_id, role)
select id, 'student' from public.users
on conflict (user_id, role) do nothing;

insert into public.user_roles (user_id, role)
select id, 'admin' from public.users where role = 'admin'
on conflict (user_id, role) do nothing;

insert into public.user_roles (user_id, role)
select id, 'organizer' from public.users where role = 'organizer'
on conflict (user_id, role) do nothing;

-- Existing submitters keep organizer access (they already have submissions
-- in the queue). This preserves the current authorization model for legacy
-- users who have already submitted hackathons.
insert into public.user_roles (user_id, role)
select distinct s.user_id, 'organizer'
from public.hackathon_submissions s
where s.user_id is not null
on conflict (user_id, role) do nothing;

-- Set users.role to 'student' for anyone who still has the legacy 'user'
-- value, so the single-role column stays consistent with user_roles.
update public.users
set role = 'student'
where role = 'user';

notify pgrst, 'reload schema';
