-- Time off requests, and one simple rule for how far up the chart approvals go.

alter type public.request_status add value 'cancelled';

-- Requests climb from the person directly above up to this position's level, for every kind of
-- request. Null means the person directly above is enough.
alter table public.positions
  add column approves_up_to uuid,
  add foreign key (company_id, approves_up_to) references public.positions (company_id, id)
    on delete set null (approves_up_to);
create index positions_approves_up_to on public.positions (company_id, approves_up_to);

create function private.check_reach() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.approves_up_to = new.id or private.access_of(new.approves_up_to) = 'user' then
    raise exception 'approver_not_allowed';
  end if;
  return new;
end;
$$;
create trigger check_reach before insert or update of approves_up_to on public.positions
  for each row when (new.approves_up_to is not null) execute function private.check_reach();

create type public.day_part as enum ('morning', 'afternoon', 'evening', 'night');

create table public.time_off (
  request_id uuid primary key references public.approval_requests (id) on delete cascade,
  starts_on date not null,
  ends_on date not null,
  -- The same parts of every day in the range. All four mean full days.
  parts public.day_part[] not null check (cardinality(parts) between 1 and 4),
  reason text check (char_length(btrim(reason)) between 1 and 500),
  check (ends_on >= starts_on and ends_on - starts_on < 366)
);

-- Who approves for someone, nearest first. People without access are skipped, so nothing waits
-- for someone who has left.
create function private.approvers_of(p_member uuid) returns table (step integer, position_name text, approver_id uuid, approver_name text)
language sql stable security definer set search_path = '' as $$
  with recursive above as (
    select boss.id, boss.manager_id, 1 as distance
    from public.members m join public.members boss on boss.id = m.manager_id where m.id = p_member
    union all
    select m.id, m.manager_id, a.distance + 1
    from public.members m join above a on m.id = a.manager_id where a.distance < 20
  ),
  chain as (
    select row_number() over (order by a.distance)::integer as step, p.name, p.rank, m.id, m.full_name
    from above a join public.members m on m.id = a.id join public.positions p on p.id = m.position_id
    where m.active and p.access <> 'user'
  )
  select c.step, c.name, c.id, c.full_name from chain c
  where c.step = 1 or c.rank <= (
    select top.rank from public.members m
    join public.positions p on p.id = m.position_id
    join public.positions top on top.id = p.approves_up_to
    where m.id = p_member
  )
  order by c.step;
$$;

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
  select new_id, a.step, a.position_name, a.approver_id from private.approvers_of(me.id) a;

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

create function private.request_time_off(p_from date, p_to date, p_parts public.day_part[], p_reason text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid;
  chosen public.day_part[];
  new_id uuid;
begin
  -- Locks the person's record, so pressing Submit twice can't book the same days twice.
  select id into me from public.members where user_id = auth.uid() and active for update;
  if me is null then raise exception 'not_allowed'; end if;

  select array_agg(distinct part order by part) into chosen from unnest(p_parts) as part where part is not null;
  if chosen is null then raise exception 'time_off_parts'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from >= 366 then raise exception 'time_off_dates'; end if;
  -- A day of slack, because it can still be yesterday where the person is.
  if p_from < (now() at time zone 'utc')::date - 1 then raise exception 'time_off_past'; end if;
  if exists (
    select 1 from public.time_off t join public.approval_requests r on r.id = t.request_id
    where r.member_id = me and r.status in ('pending', 'approved')
      and t.starts_on <= p_to and t.ends_on >= p_from and t.parts && chosen
  ) then
    raise exception 'time_off_overlap';
  end if;

  new_id := private.submit_request('time_off', 'Time off');
  insert into public.time_off (request_id, starts_on, ends_on, parts, reason)
  values (new_id, p_from, p_to, chosen, nullif(btrim(p_reason), ''));
  return new_id;
end;
$$;

create function private.cancel_request(p_request uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  req public.approval_requests;
begin
  select * into req from public.approval_requests where id = p_request for update;
  if req.id is null or req.member_id is distinct from private.my_member_id() then raise exception 'not_allowed'; end if;
  if req.status <> 'pending' then raise exception 'already_decided'; end if;
  update public.approval_requests set status = 'cancelled', decided_at = now() where id = req.id;
end;
$$;

-- Someone's own requests with every step. Regular users can't read `members`, so this is the only
-- place they see who approves: the people deciding on their own requests, by name.
create function private.my_requests() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc), '[]') from (
    select r.id, r.kind, r.summary, r.status, r.current_step, r.created_at, r.decided_at,
      (select jsonb_build_object('starts_on', t.starts_on, 'ends_on', t.ends_on, 'parts', t.parts, 'reason', t.reason)
       from public.time_off t where t.request_id = r.id) as time_off,
      (select coalesce(jsonb_agg(jsonb_build_object(
          'step', s.step, 'position', s.approver_position, 'approver', a.full_name, 'status', s.status,
          'decided_by', d.full_name, 'decided_at', s.decided_at, 'note', s.note
        ) order by s.step), '[]')
       from public.approval_request_steps s
       left join public.members a on a.id = s.approver_id
       left join public.members d on d.id = s.decided_by
       where s.request_id = r.id) as steps
    from public.approval_requests r
    where r.member_id = private.my_member_id()
    order by r.created_at desc limit 50
  ) q;
$$;

create function private.my_approvers() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('position', a.position_name, 'name', a.approver_name) order by a.step), '[]')
  from private.approvers_of(private.my_member_id()) a;
$$;

-- What the website may call ---------------------------------------------------------------

create function public.request_time_off(p_from date, p_to date, p_parts public.day_part[], p_reason text default null) returns uuid
language sql security invoker set search_path = '' as $$ select private.request_time_off(p_from, p_to, p_parts, p_reason); $$;
create function public.cancel_request(p_request uuid) returns void
language sql security invoker set search_path = '' as $$ select private.cancel_request(p_request); $$;
create function public.my_requests() returns jsonb
language sql stable security invoker set search_path = '' as $$ select private.my_requests(); $$;
create function public.my_approvers() returns jsonb
language sql stable security invoker set search_path = '' as $$ select private.my_approvers(); $$;

alter table public.time_off enable row level security;
revoke all on public.time_off from anon, authenticated;
grant select on public.time_off to authenticated;
create policy "Time off of requests you can see" on public.time_off for select to authenticated
  using (private.can_see_request(request_id));

revoke all on function private.check_reach, private.approvers_of, private.request_time_off, private.cancel_request,
  private.my_requests, private.my_approvers from public, anon, authenticated;
revoke all on function public.request_time_off, public.cancel_request, public.my_requests, public.my_approvers
  from public, anon, authenticated;
grant execute on function private.request_time_off, private.cancel_request, private.my_requests, private.my_approvers
  to authenticated;
grant execute on function public.request_time_off, public.cancel_request, public.my_requests, public.my_approvers
  to authenticated;
grant update (approves_up_to) on public.positions to authenticated;
