-- ============================================================
-- HOST ACCESS REQUESTS — Admin approval workflow for students
-- requesting organizer permissions.
--
-- Run this file in the Supabase SQL editor. Idempotent.
-- ============================================================

-- ------------------------------------------------------------
-- 1. host_access_requests table
-- ------------------------------------------------------------
create table if not exists public.host_access_requests (
  id                      uuid primary key default gen_random_uuid(),
  user_id                 uuid not null references public.users (id) on delete cascade,
  organization_name       text not null,
  organizer_type          text not null
                          check (organizer_type in (
                            'college_university',
                            'student_developer_club',
                            'company',
                            'event_organization',
                            'independent_organizer',
                            'other'
                          )),
  reason                  text not null,
  website                 text,
  status                  text not null default 'pending'
                          check (status in (
                            'pending',
                            'approved',
                            'rejected',
                            'completed',
                            'cancelled'
                          )),
  reviewed_by             uuid references public.users (id),
  reviewed_at             timestamptz,
  admin_note              text,
  onboarding_completed_at timestamptz,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

-- One active (pending or approved) request per user
create unique index if not exists idx_host_access_requests_one_active
  on public.host_access_requests (user_id)
  where status in ('pending', 'approved');

create index if not exists idx_host_access_requests_status
  on public.host_access_requests (status);
create index if not exists idx_host_access_requests_user
  on public.host_access_requests (user_id);

alter table public.host_access_requests enable row level security;

-- ------------------------------------------------------------
-- 2. updated_at trigger
-- ------------------------------------------------------------
drop trigger if exists update_host_access_request_timestamp on public.host_access_requests;
create trigger update_host_access_request_timestamp
  before update on public.host_access_requests
  for each row execute function public.update_updated_at();

-- ------------------------------------------------------------
-- 3. Atomic onboarding completion RPC
--    Creates/updates organizer profile, adds organizer role,
--    and marks the request as completed — all in one transaction.
-- ------------------------------------------------------------
create or replace function public.complete_organizer_onboarding(
  p_user_id uuid,
  p_request_id uuid,
  p_organization_name text,
  p_designation text,
  p_organizer_type text,
  p_contact_email text,
  p_website text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request record;
  v_profile_id uuid;
begin
  -- 1. Validate the request belongs to this user and is approved
  select * into v_request
  from public.host_access_requests
  where id = p_request_id
    and user_id = p_user_id
    and status = 'approved'
  for update;

  if not found then
    raise exception 'No approved request found for this user'
      using errcode = 'P0001';
  end if;

  -- 2. Create or update organizer profile
  insert into public.organizer_profiles (
    user_id, organization_name, designation, organizer_type,
    contact_email, website
  ) values (
    p_user_id,
    coalesce(p_organization_name, ''),
    coalesce(p_designation, ''),
    coalesce(p_organizer_type, 'other'),
    p_contact_email,
    p_website
  )
  on conflict (user_id) do update set
    organization_name = excluded.organization_name,
    designation = excluded.designation,
    organizer_type = excluded.organizer_type,
    contact_email = excluded.contact_email,
    website = excluded.website,
    updated_at = now()
  returning id into v_profile_id;

  -- 3. Add organizer role (idempotent)
  insert into public.user_roles (user_id, role)
  values (p_user_id, 'organizer')
  on conflict (user_id, role) do nothing;

  -- 4. Mark request as completed
  update public.host_access_requests
  set status = 'completed',
      onboarding_completed_at = now(),
      updated_at = now()
  where id = p_request_id;

  return jsonb_build_object(
    'success', true,
    'profile_id', v_profile_id,
    'request_id', p_request_id
  );
end;
$$;

-- Grant execute to service role only (backend calls via adminClient)
REVOKE EXECUTE ON FUNCTION
public.complete_organizer_onboarding(
    uuid, uuid, text, text, text, text, text
)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.complete_organizer_onboarding(
    uuid, uuid, text, text, text, text, text
)
TO service_role;

notify pgrst, 'reload schema';
