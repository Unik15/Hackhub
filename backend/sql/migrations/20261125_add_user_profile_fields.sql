-- "Me" profile: headline, about and public links.
-- Avatar stays initials-only (no upload storage), so `avatar_url` is untouched.
alter table users
  add column if not exists headline text,
  add column if not exists about text,
  add column if not exists github_url text,
  add column if not exists linkedin_url text,
  add column if not exists portfolio_url text;
