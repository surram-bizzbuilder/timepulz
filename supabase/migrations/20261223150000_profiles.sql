-- One profile per registered person. Emails, password hashes and sessions stay in
-- Supabase's own `auth` schema, which the website can't read.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 100),
  created_at timestamptz not null default now()
);

-- Row level security: nothing is visible or editable unless a policy below allows it.
alter table public.profiles enable row level security;

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;

create policy "People can read their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "People can edit their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Create the profile in the same transaction as the account, for email and Google alike.
-- Lives in a schema the API doesn't expose.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create function private.create_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    left(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')), 100)
  );
  return new;
end;
$$;

revoke all on function private.create_profile() from public, anon, authenticated;

create trigger create_profile_after_signup
  after insert on auth.users
  for each row execute function private.create_profile();
