-- ============================================================
-- DIAGNOSTIC: Identify users who may have incorrectly received
-- the organizer role via the submission backfill migration.
-- Run this in the Supabase SQL editor to inspect affected rows.
-- ============================================================

-- 1. Users with organizer role but NO organizer profile
--    (likely students who submitted hackathons before the migration)
select
  ur.user_id,
  u.email,
  u.role as legacy_role,
  ur.role,
  ur.created_at as role_granted_at,
  op.id as has_organizer_profile
from public.user_roles ur
join public.users u on u.id = ur.user_id
left join public.organizer_profiles op on op.user_id = ur.user_id
where ur.role = 'organizer'
  and op.id is null
order by ur.created_at;

-- 2. Users with both student and organizer roles (dual-role)
select
  ur.user_id,
  u.email,
  array_agg(ur.role order by ur.role) as roles
from public.user_roles ur
join public.users u on u.id = ur.user_id
group by ur.user_id, u.email
having count(*) > 1
order by u.email;

-- 3. Organizer profiles without a corresponding organizer role
select
  op.user_id,
  u.email,
  op.organization_name,
  (select array_agg(role) from public.user_roles where user_id = op.user_id) as current_roles
from public.organizer_profiles op
join public.users u on u.id = op.user_id
where not exists (
  select 1 from public.user_roles ur
  where ur.user_id = op.user_id and ur.role = 'organizer'
);