-- People who always keep super admin access. Only someone working directly on the database can
-- lock or unlock a person: the website has no permission to write this column.
alter table public.members add column locked boolean not null default false;

create function private.keep_locked_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and old.locked
    and (new.position_id, new.active) is distinct from (old.position_id, old.active) then
    raise exception 'locked_member';
  end if;
  return new;
end;
$$;
create trigger keep_locked_member before update on public.members
  for each row execute function private.keep_locked_member();

-- The same protection when the whole position would lose super admin access.
create function private.keep_locked_position() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and new.access <> 'super_admin'
    and exists (select 1 from public.members where position_id = new.id and locked) then
    raise exception 'locked_member';
  end if;
  return new;
end;
$$;
create trigger keep_locked_position before update of access on public.positions
  for each row execute function private.keep_locked_position();

revoke all on function private.keep_locked_member, private.keep_locked_position from public, anon, authenticated;
