-- Each company describes its own business, then builds its hierarchy from that.

alter table public.companies
  add column industry text check (char_length(btrim(industry)) between 1 and 60),
  add column line_of_business text check (char_length(btrim(line_of_business)) between 1 and 60),
  -- Null until a super admin has finished the first-time setup.
  add column configured_at timestamptz,
  -- Only a test company can be cleared and set up again.
  add column is_test boolean not null default false;

update public.companies set configured_at = created_at;

-- Setup moves everyone at once, including the person running it and locked accounts, always to a
-- position with the same access. This tells the row-by-row rules to stand aside while it does.
-- Only the functions below can switch it on: the website can't call set_config.
create function private.in_setup() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(current_setting('timepulz.in_setup', true), '') = 'on';
$$;

create or replace function private.check_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.in_setup() then return new; end if;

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

create or replace function private.keep_locked_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and old.locked and not private.in_setup()
    and (new.position_id, new.active) is distinct from (old.position_id, old.active) then
    raise exception 'locked_member';
  end if;
  return new;
end;
$$;

-- Swaps a company's whole hierarchy for a new one, listed from the top down:
--   [{"name": "Plant head", "access": "super_admin", "approvers": []},
--    {"name": "Team lead", "access": "admin", "approvers": [0]}, ...]
-- `approvers` are places in the same list, in the order they approve. Everyone keeps their access:
-- super admins go to the highest super admin position, others to the lowest at their level.
create function private.replace_hierarchy(p_company uuid, p_positions jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  total integer := jsonb_array_length(p_positions);
  old_ids uuid[];
  new_ids uuid[];
  top_super uuid;
  low_admin uuid;
  low_user uuid;
begin
  if total not between 2 and 30 then raise exception 'hierarchy_size'; end if;

  perform set_config('timepulz.in_setup', 'on', true);

  delete from public.approval_requests where company_id = p_company;
  delete from public.approval_steps where company_id = p_company;
  select array_agg(id) into old_ids from public.positions where company_id = p_company;
  -- Frees the old names, as the new hierarchy may use the same ones.
  update public.positions set name = id::text where company_id = p_company;

  select array_agg(gen_random_uuid()) into new_ids from generate_series(1, total);
  insert into public.positions (id, company_id, name, access, rank)
  select new_ids[n], p_company, item ->> 'name', (item ->> 'access')::public.access_level, total - n::integer + 1
  from jsonb_array_elements(p_positions) with ordinality as t (item, n);

  select id into top_super from public.positions where id = any (new_ids) and access = 'super_admin' order by rank desc limit 1;
  select id into low_user from public.positions where id = any (new_ids) and access = 'user' order by rank limit 1;
  select id into low_admin from public.positions where id = any (new_ids) and access = 'admin' order by rank limit 1;
  if top_super is null then raise exception 'needs_super_admin'; end if;
  if low_user is null then raise exception 'needs_user'; end if;

  update public.members m
  set position_id = case p.access
    when 'super_admin' then top_super
    -- Without an admin level, former admins become users: access is never raised.
    when 'admin' then coalesce(low_admin, low_user)
    else low_user
  end
  from public.positions p
  where p.id = m.position_id and m.company_id = p_company;

  -- A user can't be anyone's manager.
  update public.members r set manager_id = null
  from public.members m join public.positions p on p.id = m.position_id
  where r.manager_id = m.id and r.company_id = p_company and p.access = 'user';

  delete from public.positions where id = any (old_ids);

  insert into public.approval_steps (company_id, position_id, kind, step, approver_position_id)
  select p_company, new_ids[t.n], k, a.step, new_ids[a.place::integer + 1]
  from jsonb_array_elements(p_positions) with ordinality as t (item, n)
  cross join lateral jsonb_array_elements_text(coalesce(t.item -> 'approvers', '[]')) with ordinality as a (place, step)
  cross join unnest(enum_range(null::public.request_kind)) as k;

  perform set_config('timepulz.in_setup', '', true);
end;
$$;

create function private.set_up_company(p_industry text, p_line text, p_positions jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  company public.companies;
begin
  if private.my_access() is distinct from 'super_admin' then raise exception 'not_allowed'; end if;
  select * into company from public.companies where id = private.my_company_id() for update;
  if company.configured_at is not null then raise exception 'already_set_up'; end if;
  perform private.replace_hierarchy(company.id, p_positions);
  update public.companies
  set industry = btrim(p_industry), line_of_business = nullif(btrim(p_line), ''), configured_at = now()
  where id = company.id;
end;
$$;

create function private.set_business(p_industry text, p_line text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if private.my_access() is distinct from 'super_admin' then raise exception 'not_allowed'; end if;
  update public.companies
  set industry = btrim(p_industry), line_of_business = nullif(btrim(p_line), '')
  where id = private.my_company_id();
end;
$$;

-- For testing: back to an empty company. People stay, in plain positions that match their access.
create function private.clear_company(p_confirm text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  company public.companies;
begin
  if private.my_access() is distinct from 'super_admin' then raise exception 'not_allowed'; end if;
  select * into company from public.companies where id = private.my_company_id() for update;
  if not company.is_test then raise exception 'not_a_test_company'; end if;
  if lower(btrim(p_confirm)) is distinct from lower(btrim(company.name)) then raise exception 'wrong_name'; end if;
  perform private.replace_hierarchy(company.id, '[
    {"name": "Super admin", "access": "super_admin"},
    {"name": "Admin", "access": "admin"},
    {"name": "User", "access": "user"}
  ]');
  update public.companies set industry = null, line_of_business = null, configured_at = null where id = company.id;
end;
$$;

-- What the website may call -----------------------------------------------------------------

create function public.set_up_company(p_industry text, p_line text, p_positions jsonb) returns void
language sql security invoker set search_path = '' as $$ select private.set_up_company(p_industry, p_line, p_positions); $$;

create function public.set_business(p_industry text, p_line text) returns void
language sql security invoker set search_path = '' as $$ select private.set_business(p_industry, p_line); $$;

create function public.clear_company(p_confirm text) returns void
language sql security invoker set search_path = '' as $$ select private.clear_company(p_confirm); $$;

create or replace function public.my_access() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'owner', private.is_owner(),
    'member_id', private.my_member_id(),
    'access', private.my_access(),
    'company', (
      select jsonb_build_object(
        'id', id, 'name', name, 'industry', industry, 'line_of_business', line_of_business,
        'configured', configured_at is not null, 'is_test', is_test
      )
      from public.companies where id = private.my_company_id()
    )
  );
$$;

-- Same as before, plus whether it is a test company.
drop function public.create_company(text, text, text, text);
create function public.create_company(
  p_name text, p_position text, p_admin_name text, p_admin_email text, p_test boolean default false
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  new_company uuid := gen_random_uuid();
  new_position uuid := gen_random_uuid();
begin
  insert into public.companies (id, name, is_test) values (new_company, btrim(p_name), p_test);
  insert into public.positions (id, company_id, name, access, rank)
  values (new_position, new_company, p_position, 'super_admin', 100);
  insert into public.members (company_id, email, full_name, position_id)
  values (new_company, lower(btrim(p_admin_email)), p_admin_name, new_position);
  return new_company;
end;
$$;

revoke all on function private.in_setup, private.replace_hierarchy, private.set_up_company, private.set_business,
  private.clear_company from public, anon, authenticated;
revoke all on function public.set_up_company, public.set_business, public.clear_company, public.create_company
  from public, anon, authenticated;
grant execute on function private.set_up_company, private.set_business, private.clear_company to authenticated;
grant execute on function public.set_up_company, public.set_business, public.clear_company, public.create_company to authenticated;
grant insert (is_test) on public.companies to authenticated;
