-- Notifications: what each person should know about, for 90 days.
-- Triggers write them, so every kind of request gets them, including kinds built later.

create type private.notification_kind as enum (
  'approval_needed', 'request_approved', 'request_rejected', 'request_cancelled',
  -- For Timesheets, once it exists. Nothing creates these yet.
  'timesheet_due'
);

-- In the private schema, so the website can only reach it through the functions below.
create table private.notifications (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  member_id uuid not null,
  kind private.notification_kind not null,
  -- Null for reminders that aren't about a request. Names and dates are read from the request.
  request_id uuid references public.approval_requests (id) on delete cascade,
  -- The approval step it was about.
  step integer,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  foreign key (company_id, member_id) references public.members (company_id, id) on delete cascade,
  check (request_id is not null or kind = 'timesheet_due')
);
create index notifications_member on private.notifications (company_id, member_id, created_at desc);
create index notifications_request on private.notifications (request_id);
alter table private.notifications enable row level security;
revoke all on private.notifications from public, anon, authenticated;

-- Old ones go whenever the same person gets a new one, so nothing needs a schedule.
create function private.forget_old_notifications() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.notifications
  where company_id = new.company_id and member_id = new.member_id and created_at < now() - interval '90 days';
  return null;
end;
$$;
create trigger forget_old_notifications after insert on private.notifications
  for each row execute function private.forget_old_notifications();

-- Tells whoever can decide a step: the assigned approver, or every super admin when there is
-- none, or when the approver has since lost access.
create function private.notify_step(p_request uuid, p_step integer) returns void
language sql security definer set search_path = '' as $$
  with req as (
    select r.company_id, r.member_id, s.approver_id
    from public.approval_requests r join public.approval_request_steps s on s.request_id = r.id and s.step = p_step
    where r.id = p_request
  ),
  able as (
    select m.id, p.access from req
    join public.members m on m.company_id = req.company_id and m.active and m.id <> req.member_id
    join public.positions p on p.id = m.position_id and p.access <> 'user'
  )
  insert into private.notifications (company_id, member_id, kind, request_id, step)
  select req.company_id, able.id, 'approval_needed', p_request, p_step from req, able
  where able.id = req.approver_id
    or (able.access = 'super_admin' and not exists (select 1 from able a where a.id = req.approver_id));
$$;

create function private.notify_first_step() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.notify_step(new.request_id, new.step);
  return null;
end;
$$;
create trigger notify_first_step after insert on public.approval_request_steps
  for each row when (new.step = 1) execute function private.notify_first_step();

create function private.notify_progress() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'cancelled' then
    -- Only those it was still waiting for.
    insert into private.notifications (company_id, member_id, kind, request_id, step)
    select n.company_id, n.member_id, 'request_cancelled', new.id, n.step from private.notifications n
    where n.request_id = new.id and n.kind = 'approval_needed' and n.step = old.current_step;
  end if;

  -- Whoever decided, nobody else needs to act on that step any more.
  update private.notifications set read_at = now()
  where request_id = new.id and kind = 'approval_needed' and read_at is null;

  if new.status = 'pending' then
    perform private.notify_step(new.id, new.current_step);
  elsif new.status in ('approved', 'rejected')
    -- Approved automatically has no steps, and the person already saw it happen.
    and exists (select 1 from public.approval_request_steps where request_id = new.id) then
    insert into private.notifications (company_id, member_id, kind, request_id)
    values (new.company_id, new.member_id,
      case new.status when 'approved' then 'request_approved' else 'request_rejected' end::private.notification_kind, new.id);
  end if;
  return null;
end;
$$;
create trigger notify_progress after update of status, current_step on public.approval_requests
  for each row when (old.status is distinct from new.status or old.current_step is distinct from new.current_step)
  execute function private.notify_progress();

create function private.my_notifications() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc, q.id), '[]') from (
    select n.id, n.kind, n.created_at, n.read_at is not null as read,
      -- Still theirs to decide.
      n.kind = 'approval_needed' and r.status = 'pending' and r.current_step = n.step as open,
      r.kind as request_kind, r.summary, who.full_name as person,
      last.full_name as decided_by, last.note,
      (select jsonb_build_object('starts_on', t.starts_on, 'ends_on', t.ends_on, 'parts', t.parts, 'reason', t.reason)
       from public.time_off t where t.request_id = r.id) as time_off
    from private.notifications n
    left join public.approval_requests r on r.id = n.request_id
    left join public.members who on who.id = r.member_id
    left join lateral (
      select d.full_name, s.note from public.approval_request_steps s join public.members d on d.id = s.decided_by
      where s.request_id = r.id and n.kind in ('request_approved', 'request_rejected')
      order by s.step desc limit 1
    ) last on true
    where n.member_id = private.my_member_id() and n.created_at >= now() - interval '90 days'
    order by n.created_at desc, n.id limit 200
  ) q;
$$;

-- What the bell shows. Small, because it's asked for often.
create function private.my_unread() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('count', count(*), 'newest', max(created_at)) from private.notifications
  where member_id = private.my_member_id() and read_at is null and created_at >= now() - interval '90 days';
$$;

-- Null marks everything as read.
create function private.read_notifications(p_ids uuid[]) returns void
language sql security definer set search_path = '' as $$
  update private.notifications set read_at = now()
  where member_id = private.my_member_id() and read_at is null and (p_ids is null or id = any (p_ids));
$$;

-- What the website may call ---------------------------------------------------------------

create function public.my_notifications() returns jsonb
language sql stable security invoker set search_path = '' as $$ select private.my_notifications(); $$;
create function public.my_unread() returns jsonb
language sql stable security invoker set search_path = '' as $$ select private.my_unread(); $$;
create function public.read_notifications(p_ids uuid[] default null) returns void
language sql security invoker set search_path = '' as $$ select private.read_notifications(p_ids); $$;

revoke all on function private.forget_old_notifications, private.notify_step, private.notify_first_step,
  private.notify_progress, private.my_notifications, private.my_unread, private.read_notifications
  from public, anon, authenticated;
revoke all on function public.my_notifications, public.my_unread, public.read_notifications from public, anon, authenticated;
grant execute on function private.my_notifications, private.my_unread, private.read_notifications to authenticated;
grant execute on function public.my_notifications, public.my_unread, public.read_notifications to authenticated;

-- Requests already waiting get theirs now.
select private.notify_step(id, current_step) from public.approval_requests where status = 'pending';
