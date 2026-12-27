-- How many people above someone must approve, one after the other: usually their position's
-- number, or their own if a super admin gave them one. Everyone above is stored as 20.
--
-- This replaces positions.approves_up_to, which goes once no website version reads it.
alter table public.positions add column approvals smallint not null default 1 check (approvals in (1, 2, 3, 20));
alter table public.members add column approvals smallint check (approvals in (1, 2, 3, 20));

-- Admins may edit regular users, but not how closely those are checked. Nobody sets their own.
create function private.check_approvals() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.in_setup() then
    -- A new hierarchy starts without exceptions.
    new.approvals := null;
  elsif auth.uid() is not null and new.approvals is distinct from old.approvals then
    if private.my_access() is distinct from 'super_admin' then raise exception 'not_allowed'; end if;
    if old.user_id = auth.uid() then raise exception 'own_record'; end if;
  end if;
  return new;
end;
$$;
create trigger check_approvals before update on public.members
  for each row execute function private.check_approvals();

create or replace function private.approvers_of(p_member uuid) returns table (step integer, position_name text, approver_id uuid, approver_name text)
language sql stable security definer set search_path = '' as $$
  with recursive above as (
    select boss.id, boss.manager_id, 1 as distance
    from public.members m join public.members boss on boss.id = m.manager_id where m.id = p_member
    union all
    select m.id, m.manager_id, a.distance + 1
    from public.members m join above a on m.id = a.manager_id where a.distance < 20
  )
  select row_number() over (order by a.distance)::integer, p.name, m.id, m.full_name
  from above a join public.members m on m.id = a.id join public.positions p on p.id = m.position_id
  where m.active and p.access <> 'user'
  order by a.distance
  limit (
    select coalesce(m.approvals, p.approvals)
    from public.members m join public.positions p on p.id = m.position_id where m.id = p_member
  );
$$;

-- Saves a person together with their own number of approvals, all or nothing.
--   p_approvals  null leaves it alone, 0 goes back to the position's usual number
create function public.save_person(
  p_member uuid, p_name text, p_email text, p_position uuid, p_manager uuid,
  p_contact jsonb, p_reports uuid[], p_new_level jsonb, p_approvals integer
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  who uuid := public.save_person(p_member, p_name, p_email, p_position, p_manager, p_contact, p_reports, p_new_level);
begin
  if p_approvals is not null then
    update public.members set approvals = nullif(p_approvals, 0) where id = who;
    if not found then raise exception 'not_allowed'; end if;
  end if;
  return who;
end;
$$;

revoke all on function private.check_approvals from public, anon, authenticated;
revoke all on function public.save_person(uuid, text, text, uuid, uuid, jsonb, uuid[], jsonb, integer)
  from public, anon, authenticated;
grant execute on function public.save_person(uuid, text, text, uuid, uuid, jsonb, uuid[], jsonb, integer) to authenticated;
grant update (approvals) on public.positions to authenticated;
grant update (approvals) on public.members to authenticated;
