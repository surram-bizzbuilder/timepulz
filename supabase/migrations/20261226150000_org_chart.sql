-- The org chart decides who approves: requests climb from a person to whoever is above them.
--
-- positions.rank is now the level: positions with the same rank sit side by side.

-- Contact details live apart from `members`, because every admin can read that table.
create table public.member_contacts (
  member_id uuid primary key references public.members (id) on delete cascade,
  phone text check (phone ~ '^[0-9+(). x-]{5,40}$'),
  address text check (char_length(btrim(address)) between 1 and 300)
);

-- How many people above someone must approve, one after the other. Without a row, it is one.
create table public.approval_levels (
  company_id uuid not null references public.companies (id) on delete cascade,
  position_id uuid not null,
  kind public.request_kind not null,
  -- 20 stands for everyone above.
  levels integer not null check (levels between 1 and 20),
  primary key (position_id, kind),
  foreign key (company_id, position_id) references public.positions (company_id, id) on delete cascade
);
create index approval_levels_company on public.approval_levels (company_id, position_id);
create trigger audit after insert or update or delete on public.approval_levels
  for each row execute function private.write_audit();

-- Carry over the old steps as a number of approvals. The empty table goes once no website version reads it.
insert into public.approval_levels (company_id, position_id, kind, levels)
select company_id, position_id, kind, count(*) from public.approval_steps group by 1, 2, 3;
delete from public.approval_steps;

create function private.can_manage_contact(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m join public.positions p on p.id = m.position_id
    where m.id = target and m.company_id = private.my_company_id()
      and (private.my_access() = 'super_admin' or (private.my_access() = 'admin' and p.access = 'user'))
  );
$$;

-- Records that contact details changed, never the details themselves.
create function private.audit_contact() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_log (company_id, actor, subject, action, after)
  select company_id, auth.uid(), 'member_contacts', lower(tg_op), jsonb_build_object('member_id', id)
  from public.members where id = new.member_id;
  return null;
end;
$$;
create trigger audit after insert or update on public.member_contacts
  for each row execute function private.audit_contact();

-- Nobody may report to someone at their own level or below.
create function private.check_levels(p_company uuid, p_members uuid[]) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.members m
    join public.positions p on p.id = m.position_id
    join public.members boss on boss.id = m.manager_id
    join public.positions bp on bp.id = boss.position_id
    where m.company_id = p_company and m.active and bp.rank <= p.rank
      and (p_members is null or m.id = any (p_members) or m.manager_id = any (p_members))
  ) then
    raise exception 'level_order';
  end if;
end;
$$;

-- Adds or changes one person on the chart, all or nothing. It runs with the caller's own rights,
-- so row level security decides what they may touch.
--   p_contact    {"phone", "address"}, or null to leave them alone
--   p_reports    people who will report to this person from now on
--   p_new_level  {"name", "access", "below": position id}: put them in a new level under that one
create function public.save_person(
  p_member uuid, p_name text, p_email text, p_position uuid, p_manager uuid,
  p_contact jsonb default null, p_reports uuid[] default '{}', p_new_level jsonb default null
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  company uuid := private.my_company_id();
  who uuid := coalesce(p_member, gen_random_uuid());
  place uuid := p_position;
  before public.members;
  upper_rank integer;
  changed integer;
begin
  if company is null then raise exception 'not_allowed'; end if;

  if p_new_level is not null then
    if private.my_access() is distinct from 'super_admin' then raise exception 'not_allowed'; end if;
    select rank into upper_rank from public.positions
    where id = (p_new_level ->> 'below')::uuid and company_id = company;
    if upper_rank is null then raise exception 'not_allowed'; end if;
    place := gen_random_uuid();
    update public.positions set rank = rank + 1 where company_id = company and rank >= upper_rank;
    insert into public.positions (id, company_id, name, access, rank)
    values (place, company, p_new_level ->> 'name', (p_new_level ->> 'access')::public.access_level, upper_rank);
  end if;

  if p_member is null then
    insert into public.members (id, company_id, email, full_name, position_id, manager_id)
    values (who, company, lower(btrim(p_email)), p_name, place, p_manager);
  else
    select * into before from public.members where id = who;
    update public.members
    set email = lower(btrim(p_email)), full_name = p_name, position_id = place, manager_id = p_manager
    where id = who and company_id = company;
    if not found then raise exception 'not_allowed'; end if;
  end if;

  if cardinality(p_reports) > 0 then
    update public.members set manager_id = who where id = any (p_reports) and company_id = company;
    get diagnostics changed = row_count;
    -- Row level security skips people the caller may not manage instead of failing.
    if changed <> cardinality(p_reports) then raise exception 'not_allowed'; end if;
  end if;

  if (before.position_id, before.manager_id) is distinct from (place, p_manager) or cardinality(p_reports) > 0 then
    perform private.check_levels(company, array[who]);
  end if;

  if p_contact is not null then
    insert into public.member_contacts (member_id, phone, address)
    values (who, nullif(btrim(p_contact ->> 'phone'), ''), nullif(btrim(p_contact ->> 'address'), ''))
    on conflict (member_id) do update set phone = excluded.phone, address = excluded.address;
  end if;
  return who;
end;
$$;

-- Puts every position on its level: [["owner id"], ["manager id"], ["wait id", "bus id"]], top first.
create function public.set_levels(p_levels jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  company uuid := private.my_company_id();
  changed integer;
begin
  if private.my_access() is distinct from 'super_admin' then raise exception 'not_allowed'; end if;
  update public.positions p set rank = jsonb_array_length(p_levels) - l.n::integer + 1
  from jsonb_array_elements(p_levels) with ordinality as l (ids, n)
  where p.company_id = company and l.ids ? p.id::text;
  get diagnostics changed = row_count;
  if changed <> (select count(*) from public.positions where company_id = company) then
    raise exception 'not_allowed';
  end if;
  perform private.check_levels(company, null);
end;
$$;

create function public.set_approval_levels(p_position uuid, p_levels jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if private.my_access() is distinct from 'super_admin' then raise exception 'not_allowed'; end if;
  insert into public.approval_levels (company_id, position_id, kind, levels)
  select private.my_company_id(), p_position, key::public.request_kind, value::integer
  from jsonb_each_text(p_levels)
  on conflict (position_id, kind) do update set levels = excluded.levels;
end;
$$;

-- Same as before, except that the approvers are the people above the requester on the chart.
create or replace function private.submit_request(p_kind public.request_kind, p_summary text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me public.members;
  new_id uuid;
begin
  select * into me from public.members where user_id = auth.uid() and active;
  if me.id is null then raise exception 'not_allowed'; end if;

  insert into public.approval_requests (company_id, member_id, kind, summary)
  values (me.company_id, me.id, p_kind, btrim(p_summary)) returning id into new_id;

  insert into public.approval_request_steps (request_id, step, approver_position, approver_id)
  with recursive above as (
    select m.id, m.manager_id, m.position_id, m.active, 1 as distance
    from public.members m where m.id = me.manager_id
    union all
    select m.id, m.manager_id, m.position_id, m.active, a.distance + 1
    from public.members m join above a on m.id = a.manager_id where a.distance < 20
  )
  -- People without access are skipped, so nothing waits for someone who has left.
  select new_id, row_number() over (order by a.distance), p.name, a.id
  from above a join public.positions p on p.id = a.position_id
  where a.active and p.access <> 'user'
  order by a.distance
  limit coalesce((select levels from public.approval_levels where position_id = me.position_id and kind = p_kind), 1);

  if not found then
    if private.my_access() = 'super_admin' then
      -- Nobody is above them, so there is nothing to wait for.
      update public.approval_requests set status = 'approved', decided_at = now() where id = new_id;
    else
      -- Not on the chart under anyone yet: a super admin decides, so nothing skips approval.
      insert into public.approval_request_steps (request_id, step, approver_position)
      values (new_id, 1, 'Super admin');
    end if;
  end if;
  return new_id;
end;
$$;

-- Each position now names its `level`, counted from 0 at the top:
--   [{"name": "Owner", "access": "super_admin", "level": 0}, {"name": "Wait staff", "access": "user", "level": 1},
--    {"name": "Bus staff", "access": "user", "level": 1}]
create or replace function private.replace_hierarchy(p_company uuid, p_positions jsonb) returns void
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
  select new_ids[n], p_company, item ->> 'name', (item ->> 'access')::public.access_level,
    total - coalesce((item ->> 'level')::integer, n::integer - 1)
  from jsonb_array_elements(p_positions) with ordinality as t (item, n);

  select id into top_super from public.positions where id = any (new_ids) and access = 'super_admin'
  order by rank desc, array_position(new_ids, id) limit 1;
  select id into low_user from public.positions where id = any (new_ids) and access = 'user'
  order by rank, array_position(new_ids, id) limit 1;
  select id into low_admin from public.positions where id = any (new_ids) and access = 'admin'
  order by rank, array_position(new_ids, id) limit 1;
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

  -- Whoever now shares a level with their manager reports to the next person above instead.
  update public.members r
  set manager_id = (
    with recursive above as (
      select m.id, m.manager_id, m.position_id, 1 as distance from public.members m where m.id = r.manager_id
      union all
      select m.id, m.manager_id, m.position_id, a.distance + 1
      from public.members m join above a on m.id = a.manager_id where a.distance < 20
    )
    select a.id from above a join public.positions p on p.id = a.position_id join public.members m on m.id = a.id
    where p.access <> 'user' and m.active and p.rank > (select rank from public.positions where id = r.position_id)
    order by a.distance limit 1
  )
  from public.members boss join public.positions bp on bp.id = boss.position_id
  where r.manager_id = boss.id and r.company_id = p_company
    and (bp.access = 'user' or bp.rank <= (select rank from public.positions where id = r.position_id));

  delete from public.positions where id = any (old_ids);

  perform set_config('timepulz.in_setup', '', true);
end;
$$;

-- Super admins name their own business, during setup or at any time after.
create function private.rename_company(p_company uuid, p_name text) returns void
language sql security definer set search_path = '' as $$
  update public.companies set name = btrim(p_name) where id = p_company and p_name is not null;
$$;

drop function public.set_up_company(text, text, jsonb);
drop function public.set_business(text, text);

create function private.set_up_company(p_industry text, p_line text, p_positions jsonb, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.set_up_company(p_industry, p_line, p_positions);
  perform private.rename_company(private.my_company_id(), p_name);
end;
$$;
create function private.set_business(p_industry text, p_line text, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.set_business(p_industry, p_line);
  perform private.rename_company(private.my_company_id(), p_name);
end;
$$;

create function public.set_up_company(p_industry text, p_line text, p_positions jsonb, p_name text default null) returns void
language sql security invoker set search_path = '' as $$ select private.set_up_company(p_industry, p_line, p_positions, p_name); $$;
create function public.set_business(p_industry text, p_line text, p_name text default null) returns void
language sql security invoker set search_path = '' as $$ select private.set_business(p_industry, p_line, p_name); $$;

-- Permissions ----------------------------------------------------------------------------

alter table public.member_contacts enable row level security;
alter table public.approval_levels enable row level security;
revoke all on public.member_contacts, public.approval_levels from anon, authenticated;

revoke all on function private.can_manage_contact, private.audit_contact, private.check_levels, private.rename_company
  from public, anon, authenticated;
revoke all on function private.set_up_company(text, text, jsonb), private.set_up_company(text, text, jsonb, text),
  private.set_business(text, text), private.set_business(text, text, text) from public, anon, authenticated;
revoke all on function public.save_person, public.set_levels, public.set_approval_levels, public.set_up_company,
  public.set_business from public, anon, authenticated;

grant execute on function private.can_manage_contact, private.check_levels,
  private.set_up_company(text, text, jsonb, text), private.set_business(text, text, text) to authenticated;
grant execute on function public.save_person, public.set_levels, public.set_approval_levels, public.set_up_company,
  public.set_business to authenticated;

grant insert (id) on public.members to authenticated;
grant select, insert (member_id, phone, address), update (phone, address) on public.member_contacts to authenticated;
grant select, insert, update (levels) on public.approval_levels to authenticated;

create policy "Your own, and those of people you manage" on public.member_contacts for select to authenticated
  using (member_id = (select private.my_member_id()) or private.can_manage_contact(member_id));
create policy "Add details for people you manage" on public.member_contacts for insert to authenticated
  with check (private.can_manage_contact(member_id));
create policy "Edit details of people you manage" on public.member_contacts for update to authenticated
  using (private.can_manage_contact(member_id)) with check (private.can_manage_contact(member_id));

create policy "Admins see how many approve" on public.approval_levels for select to authenticated
  using (company_id = (select private.my_company_id()) and (select private.my_access()) in ('admin', 'super_admin'));
create policy "Super admins set how many approve" on public.approval_levels for insert to authenticated
  with check (company_id = (select private.my_company_id()) and (select private.my_access()) = 'super_admin');
create policy "Super admins change how many approve" on public.approval_levels for update to authenticated
  using (company_id = (select private.my_company_id()) and (select private.my_access()) = 'super_admin')
  with check (company_id = (select private.my_company_id()));
