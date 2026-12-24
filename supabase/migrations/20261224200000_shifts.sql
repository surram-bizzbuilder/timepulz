-- When people work. The landing page reads a person's own shifts; Scheduling will write them.
create table public.shifts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  member_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at and ends_at <= starts_at + interval '24 hours'),
  foreign key (company_id, member_id) references public.members (company_id, id) on delete cascade
);
create index shifts_member on public.shifts (company_id, member_id, ends_at);

alter table public.shifts enable row level security;
revoke all on public.shifts from anon, authenticated;
-- Read only for now: nobody can add or change a shift through the website until Scheduling exists.
grant select on public.shifts to authenticated;

create policy "Your own shifts, or your company's for admins" on public.shifts for select to authenticated
  using (
    member_id = (select private.my_member_id())
    or (company_id = (select private.my_company_id()) and (select private.my_access()) in ('admin', 'super_admin'))
  );
