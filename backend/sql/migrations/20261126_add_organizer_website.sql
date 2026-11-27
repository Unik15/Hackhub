-- Add website column to organizer_profiles
alter table public.organizer_profiles
  add column if not exists website text;

-- Update base schema documentation (no constraint needed; website is optional)
comment on column public.organizer_profiles.website is 'Optional organization website URL';