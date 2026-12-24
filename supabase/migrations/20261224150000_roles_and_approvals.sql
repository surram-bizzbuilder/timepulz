-- Companies, positions, people and approval steps.
--
-- Three layers of access:
--   owner        runs TimePulz: creates companies and appoints their super admins
--   super_admin  runs one company: positions, people and approval steps
--   admin        manages that company's regular users
--   user         a regular employee
-- A person's access comes from their position. It is read from these tables on every request,
-- so removing someone takes effect at once.

create type public.access_level as enum ('user', 'admin', 'super_admin');
create type public.request_kind as enum ('timesheet', 'time_off', 'schedule_change');
create type public.request_status as enum ('pending', 'approved', 'rejected');

-- Tables ---------------------------------------------------------------------------------

create table private.owners (
  email text primary key check (email = lower(email)),
  user_id uuid unique references auth.users (id) on delete set null
);

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  created_at timestamptz not null default now()
);

create table public.positions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  access public.access_level not null default 'user',
  -- Place in the hierarchy, lowest first. For display only: it grants nothing.
  rank integer not null default 0,
  unique (company_id, id)
);
create unique index positions_name on public.positions (company_id, lower(btrim(name)));

create table public.members (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  -- Filled in by the database once the owner of the email has proved it is theirs.
  user_id uuid unique references auth.users (id) on delete set null,
  email text not null unique check (email = lower(email) and email ~ '^\S+@\S+\.\S+$'),
  full_name text not null check (char_length(btrim(full_name)) between 1 and 100),
  position_id uuid not null,
  manager_id uuid,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (company_id, id),
  foreign key (company_id, position_id) references public.positions (company_id, id),
  foreign key (company_id, manager_id) references public.members (company_id, id)
);
create index members_position on public.members (company_id, position_id);
create index members_manager on public.members (company_id, manager_id);

create table public.approval_steps (
  company_id uuid not null references public.companies (id) on delete cascade,
  position_id uuid not null,
  kind public.request_kind not null,
  step integer not null check (step between 1 and 10),
  approver_position_id uuid not null,
  primary key (position_id, kind, step),
  unique (position_id, kind, approver_position_id),
  check (approver_position_id <> position_id),
  foreign key (company_id, position_id) references public.positions (company_id, id) on delete cascade,
  foreign key (company_id, approver_position_id) references public.positions (company_id, id)
);
create index approval_steps_company on public.approval_steps (company_id, position_id);
create index approval_steps_approver on public.approval_steps (company_id, approver_position_id);

create table public.approval_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  member_id uuid not null,
  kind public.request_kind not null,
  summary text not null check (char_length(btrim(summary)) between 1 and 200),
  status public.request_status not null default 'pending',
  current_step integer not null default 1,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  foreign key (company_id, member_id) references public.members (company_id, id)
);
create index approval_requests_member on public.approval_requests (company_id, member_id);
create index approval_requests_pending on public.approval_requests (company_id) where status = 'pending';

-- The steps a request started with. Later changes to approval_steps never touch these.
create table public.approval_request_steps (
  request_id uuid not null references public.approval_requests (id) on delete cascade,
  step integer not null,
  approver_position text not null,
  -- Null when nobody above the requester holds the position: a super admin decides instead.
  approver_id uuid references public.members (id),
  status public.request_status not null default 'pending',
  decided_by uuid references public.members (id),
  decided_at timestamptz,
  note text check (char_length(note) <= 500),
  primary key (request_id, step)
);
create index approval_request_steps_approver on public.approval_request_steps (approver_id);
create index approval_request_steps_decided_by on public.approval_request_steps (decided_by);

create table public.audit_log (
  id bigint generated always as identity primary key,
  company_id uuid references public.companies (id) on delete cascade,
  actor uuid,
  subject text not null,
  action text not null,
  before jsonb,
  after jsonb,
  at timestamptz not null default now()
);
create index audit_log_company on public.audit_log (company_id, at desc);

-- Who is asking? -------------------------------------------------------------------------

create function private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.owners where user_id = auth.uid());
$$;

create function private.my_member_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.members where user_id = auth.uid() and active;
$$;

create function private.my_company_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select company_id from public.members where user_id = auth.uid() and active;
$$;

create function private.my_access() returns public.access_level
language sql stable security definer set search_path = '' as $$
  select p.access from public.members m join public.positions p on p.id = m.position_id
  where m.user_id = auth.uid() and m.active;
$$;

create function private.access_of(target_position uuid) returns public.access_level
language sql stable security definer set search_path = '' as $$
  select access from public.positions where id = target_position;
$$;

create function private.can_manage(target_company uuid, target_position uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when private.is_owner() then private.access_of(target_position) = 'super_admin'
    when target_company is distinct from private.my_company_id() then false
    when private.my_access() = 'super_admin' then true
    when private.my_access() = 'admin' then private.access_of(target_position) = 'user'
    else false
  end;
$$;

create function private.can_see_request(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.approval_requests r
    where r.id = target and r.company_id = private.my_company_id() and (
      r.member_id = private.my_member_id()
      or private.my_access() = 'super_admin'
      or exists (
        select 1 from public.approval_request_steps s
        where s.request_id = r.id and s.approver_id = private.my_member_id()
      )
    )
  );
$$;

-- Rules the tables keep, whoever writes to them ------------------------------------------

create function private.check_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.full_name := btrim(new.full_name);
  new.email := lower(btrim(new.email));

  if tg_op = 'UPDATE' then
    if old.user_id is not null and old.user_id = auth.uid()
      and (new.position_id, new.manager_id, new.active) is distinct from (old.position_id, old.manager_id, old.active) then
      raise exception 'own_record';
    end if;
    if new.email <> old.email and old.user_id is not null then
      raise exception 'email_in_use_by_account';
    end if;
    if private.access_of(new.position_id) = 'user' and private.access_of(old.position_id) <> 'user'
      and exists (select 1 from public.members where manager_id = new.id and active) then
      raise exception 'still_manages';
    end if;
  end if;

  if new.manager_id is not null and (tg_op = 'INSERT' or new.manager_id is distinct from old.manager_id) then
    if not exists (
      select 1 from public.members m join public.positions p on p.id = m.position_id
      where m.id = new.manager_id and m.active and p.access <> 'user'
    ) then
      raise exception 'manager_not_allowed';
    end if;
    if exists (
      with recursive above as (
        select id, manager_id from public.members where id = new.manager_id
        union
        select m.id, m.manager_id from public.members m join above a on m.id = a.manager_id
      )
      select 1 from above where id = new.id
    ) then
      raise exception 'manager_loop';
    end if;
  end if;

  -- Join the record to its account, but only if that account has confirmed the address.
  if new.user_id is null then
    select u.id into new.user_id from auth.users u
    where lower(u.email) = new.email and u.email_confirmed_at is not null
      and not exists (select 1 from public.members where user_id = u.id);
  end if;
  return new;
end;
$$;
create trigger check_member before insert or update on public.members
  for each row execute function private.check_member();

create function private.check_position() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.name := btrim(new.name);
  if tg_op = 'UPDATE' and new.access = 'user' and old.access <> 'user' then
    if exists (select 1 from public.approval_steps where approver_position_id = new.id) then
      raise exception 'still_approves';
    end if;
    if exists (
      select 1 from public.members m join public.members r on r.manager_id = m.id and r.active
      where m.position_id = new.id
    ) then
      raise exception 'still_manages';
    end if;
  end if;
  return new;
end;
$$;
create trigger check_position before insert or update on public.positions
  for each row execute function private.check_position();

create function private.check_step() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.access_of(new.approver_position_id) = 'user' then
    raise exception 'approver_not_allowed';
  end if;
  return new;
end;
$$;
create trigger check_step before insert or update on public.approval_steps
  for each row execute function private.check_step();

-- A company can never lock itself out by losing its last super admin.
create function private.keep_super_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- One change at a time per company, so two people can't each remove the other.
  perform 1 from public.companies where id = new.company_id for update;
  if not exists (
    select 1 from public.members m join public.positions p on p.id = m.position_id
    where m.company_id = new.company_id and m.active and p.access = 'super_admin'
  ) then
    raise exception 'last_super_admin';
  end if;
  return null;
end;
$$;
create trigger keep_super_admin after update of position_id, active on public.members
  for each row execute function private.keep_super_admin();
create trigger keep_super_admin after update of access on public.positions
  for each row execute function private.keep_super_admin();

-- Join waiting records to an account the moment its email is confirmed.
create function private.join_account() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update private.owners set user_id = new.id
  where email = lower(new.email) and user_id is null;

  if not exists (select 1 from public.members where user_id = new.id) then
    update public.members set user_id = new.id
    where email = lower(new.email) and user_id is null;
  end if;
  return null;
end;
$$;
create trigger join_account_after_confirm
  after insert or update of email, email_confirmed_at on auth.users
  for each row when (new.email_confirmed_at is not null)
  execute function private.join_account();

create function private.write_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  before_row jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  after_row jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  company uuid := coalesce(after_row, before_row) ->> case tg_table_name when 'companies' then 'id' else 'company_id' end;
begin
  -- Skipped while a whole company is being deleted, as its log goes with it.
  if exists (select 1 from public.companies where id = company) then
    insert into public.audit_log (company_id, actor, subject, action, before, after)
    values (company, auth.uid(), tg_table_name, lower(tg_op), before_row, after_row);
  end if;
  return null;
end;
$$;
create trigger audit after insert or update or delete on public.companies for each row execute function private.write_audit();
create trigger audit after insert or update or delete on public.positions for each row execute function private.write_audit();
create trigger audit after insert or update or delete on public.members for each row execute function private.write_audit();
create trigger audit after insert or update or delete on public.approval_steps for each row execute function private.write_audit();

-- Requests: only these two functions can create or decide one ----------------------------

create function private.submit_request(p_kind public.request_kind, p_summary text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me public.members;
  new_id uuid;
begin
  select * into me from public.members where user_id = auth.uid() and active;
  if me.id is null then raise exception 'not_allowed'; end if;

  insert into public.approval_requests (company_id, member_id, kind, summary)
  values (me.company_id, me.id, p_kind, btrim(p_summary)) returning id into new_id;

  -- For each step, the approver is the nearest person above the requester in that position.
  insert into public.approval_request_steps (request_id, step, approver_position, approver_id)
  select new_id, row_number() over (order by s.step), p.name, (
    with recursive above as (
      select m.id, m.manager_id, m.position_id, m.active, 1 as distance
      from public.members m where m.id = me.manager_id
      union all
      select m.id, m.manager_id, m.position_id, m.active, a.distance + 1
      from public.members m join above a on m.id = a.manager_id where a.distance < 20
    )
    select id from above where position_id = s.approver_position_id and active order by distance limit 1
  )
  from public.approval_steps s join public.positions p on p.id = s.approver_position_id
  where s.position_id = me.position_id and s.kind = p_kind;

  if not found then
    if private.my_access() = 'super_admin' then
      -- Nobody is above them, so there is nothing to wait for.
      update public.approval_requests set status = 'approved', decided_at = now() where id = new_id;
    else
      -- No steps set up yet: a super admin decides, so nothing skips approval.
      insert into public.approval_request_steps (request_id, step, approver_position)
      values (new_id, 1, 'Super admin');
    end if;
  end if;
  return new_id;
end;
$$;

create function private.decide_request(p_request uuid, p_approve boolean, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.my_member_id();
  req public.approval_requests;
  assigned uuid;
begin
  if p_approve is null then raise exception 'not_allowed'; end if;
  select * into req from public.approval_requests where id = p_request for update;
  if req.id is null or me is null or req.company_id <> private.my_company_id() or req.member_id = me then
    raise exception 'not_allowed';
  end if;
  if req.status <> 'pending' then raise exception 'already_decided'; end if;

  select approver_id into assigned from public.approval_request_steps
  where request_id = req.id and step = req.current_step;
  -- The assigned manager (while still an admin), or a super admin covering for them.
  if private.my_access() <> 'super_admin' and (assigned is distinct from me or private.my_access() = 'user') then
    raise exception 'not_allowed';
  end if;

  update public.approval_request_steps
  set status = case when p_approve then 'approved' else 'rejected' end::public.request_status,
      decided_by = me, decided_at = now(), note = nullif(btrim(p_note), '')
  where request_id = req.id and step = req.current_step;

  if not p_approve then
    update public.approval_requests set status = 'rejected', decided_at = now() where id = req.id;
  elsif exists (select 1 from public.approval_request_steps where request_id = req.id and step > req.current_step) then
    update public.approval_requests set current_step = req.current_step + 1 where id = req.id;
  else
    update public.approval_requests set status = 'approved', decided_at = now() where id = req.id;
  end if;
end;
$$;

-- What the website may call. These run with the caller's own rights ----------------------

create function public.submit_request(p_kind public.request_kind, p_summary text) returns uuid
language sql security invoker set search_path = '' as $$ select private.submit_request(p_kind, p_summary); $$;

create function public.decide_request(p_request uuid, p_approve boolean, p_note text default null) returns void
language sql security invoker set search_path = '' as $$ select private.decide_request(p_request, p_approve, p_note); $$;

create function public.my_access() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'owner', private.is_owner(),
    'member_id', private.my_member_id(),
    'access', private.my_access(),
    'company', (select jsonb_build_object('id', id, 'name', name) from public.companies where id = private.my_company_id())
  );
$$;

create function public.create_company(p_name text, p_position text, p_admin_name text, p_admin_email text) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  new_company uuid := gen_random_uuid();
  new_position uuid := gen_random_uuid();
begin
  insert into public.companies (id, name) values (new_company, btrim(p_name));
  insert into public.positions (id, company_id, name, access, rank)
  values (new_position, new_company, p_position, 'super_admin', 100);
  insert into public.members (company_id, email, full_name, position_id)
  values (new_company, lower(btrim(p_admin_email)), p_admin_name, new_position);
  return new_company;
end;
$$;

-- Replaces the steps of one position for one or more kinds of request, all or nothing.
create function public.set_approval_steps(p_position uuid, p_kinds public.request_kind[], p_approvers uuid[]) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  company uuid := private.my_company_id();
begin
  if private.my_access() is distinct from 'super_admin' then raise exception 'not_allowed'; end if;
  delete from public.approval_steps where position_id = p_position and kind = any (p_kinds);
  insert into public.approval_steps (company_id, position_id, kind, step, approver_position_id)
  select company, p_position, k, a.n, a.id
  from unnest(p_kinds) as k cross join unnest(p_approvers) with ordinality as a (id, n);
end;
$$;

-- Permissions ----------------------------------------------------------------------------

alter table private.owners enable row level security;
alter table public.companies enable row level security;
alter table public.positions enable row level security;
alter table public.members enable row level security;
alter table public.approval_steps enable row level security;
alter table public.approval_requests enable row level security;
alter table public.approval_request_steps enable row level security;
alter table public.audit_log enable row level security;

revoke all on public.companies, public.positions, public.members, public.approval_steps,
  public.approval_requests, public.approval_request_steps, public.audit_log from anon, authenticated;
revoke all on private.owners from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.submit_request, public.decide_request, public.my_access,
  public.create_company, public.set_approval_steps from public, anon, authenticated;

grant usage on schema private to authenticated;
grant execute on function private.is_owner, private.my_member_id, private.my_company_id, private.my_access,
  private.access_of, private.can_manage, private.can_see_request, private.submit_request, private.decide_request
  to authenticated;
grant execute on function public.submit_request, public.decide_request, public.my_access,
  public.create_company, public.set_approval_steps to authenticated;

grant select on public.companies, public.positions, public.members, public.approval_steps,
  public.approval_requests, public.approval_request_steps, public.audit_log to authenticated;
grant insert (id, name), update (name) on public.companies to authenticated;
grant insert (id, company_id, name, access, rank), update (name, access, rank), delete on public.positions to authenticated;
grant insert (company_id, email, full_name, position_id, manager_id),
  update (email, full_name, position_id, manager_id, active) on public.members to authenticated;
grant insert, delete on public.approval_steps to authenticated;

create policy "Own company, or any for the owner" on public.companies for select to authenticated
  using (id = (select private.my_company_id()) or (select private.is_owner()));
create policy "Owner adds companies" on public.companies for insert to authenticated
  with check ((select private.is_owner()));
create policy "Owner renames companies" on public.companies for update to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));

create policy "Own company's positions, or super admin ones for the owner" on public.positions for select to authenticated
  using (company_id = (select private.my_company_id()) or ((select private.is_owner()) and access = 'super_admin'));
create policy "Super admins add positions, the owner adds a company's first" on public.positions for insert to authenticated
  with check (
    (company_id = (select private.my_company_id()) and (select private.my_access()) = 'super_admin')
    or ((select private.is_owner()) and access = 'super_admin')
  );
create policy "Super admins edit positions" on public.positions for update to authenticated
  using (company_id = (select private.my_company_id()) and (select private.my_access()) = 'super_admin')
  with check (company_id = (select private.my_company_id()));
create policy "Super admins delete positions" on public.positions for delete to authenticated
  using (company_id = (select private.my_company_id()) and (select private.my_access()) = 'super_admin');

create policy "Yourself, your company for admins, super admins for the owner" on public.members for select to authenticated
  using (
    user_id = (select auth.uid())
    or (company_id = (select private.my_company_id()) and (select private.my_access()) in ('admin', 'super_admin'))
    or ((select private.is_owner()) and private.access_of(position_id) = 'super_admin')
  );
create policy "Add people you may manage" on public.members for insert to authenticated
  with check (private.can_manage(company_id, position_id));
create policy "Edit people you may manage" on public.members for update to authenticated
  using (private.can_manage(company_id, position_id)) with check (private.can_manage(company_id, position_id));

create policy "Admins see approval steps" on public.approval_steps for select to authenticated
  using (company_id = (select private.my_company_id()) and (select private.my_access()) in ('admin', 'super_admin'));
create policy "Super admins add approval steps" on public.approval_steps for insert to authenticated
  with check (company_id = (select private.my_company_id()) and (select private.my_access()) = 'super_admin');
create policy "Super admins remove approval steps" on public.approval_steps for delete to authenticated
  using (company_id = (select private.my_company_id()) and (select private.my_access()) = 'super_admin');

create policy "Your requests and those you approve" on public.approval_requests for select to authenticated
  using (private.can_see_request(id));
create policy "Steps of requests you can see" on public.approval_request_steps for select to authenticated
  using (private.can_see_request(request_id));

create policy "Super admins read their company's log" on public.audit_log for select to authenticated
  using (company_id = (select private.my_company_id()) and (select private.my_access()) = 'super_admin');
