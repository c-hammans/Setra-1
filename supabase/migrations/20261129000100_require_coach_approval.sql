begin;

create table public.coach_access_requests (
  user_id uuid primary key references auth.users(id) on delete cascade,
  requested_at timestamptz not null default now(),
  approved_at timestamptz
);

alter table public.coach_access_requests enable row level security;
revoke all on public.coach_access_requests from public, anon, authenticated;
grant select on public.coach_access_requests to authenticated;
create policy coach_access_requests_read_own on public.coach_access_requests
  for select to authenticated using (user_id = (select auth.uid()));

create function public.request_coach_access()
returns void
language plpgsql security definer set search_path = ''
as $$
declare applicant uuid := auth.uid();
begin
  if applicant is null then raise exception 'Sign in to request coaching access'; end if;
  if exists (select 1 from public.user_roles where user_id = applicant and role = 'coach') then
    return;
  end if;
  insert into public.coach_access_requests (user_id) values (applicant)
  on conflict (user_id) do nothing;
end;
$$;

create function public.approve_coach_access(p_user_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.coach_access_requests
  set approved_at = coalesce(approved_at, now())
  where user_id = p_user_id;
  if not found then raise exception 'No coaching request for this account'; end if;

  insert into public.user_roles (user_id, role)
  values (p_user_id, 'coach') on conflict (user_id, role) do nothing;
end;
$$;

create function public.require_approved_coach_role()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.role = 'coach' and not exists (
    select 1 from public.coach_access_requests
    where user_id = new.user_id and approved_at is not null
  ) then
    -- A billing event may record seats before coach access is approved.
    return null;
  end if;
  return new;
end;
$$;

revoke all on function public.require_approved_coach_role() from public, anon, authenticated;
create trigger require_approved_coach_role
before insert or update of role, user_id on public.user_roles
for each row execute function public.require_approved_coach_role();

revoke all on function public.request_coach_access() from public, anon, authenticated;
grant execute on function public.request_coach_access() to authenticated;
revoke all on function public.approve_coach_access(uuid) from public, anon, authenticated;
grant execute on function public.approve_coach_access(uuid) to service_role;
revoke execute on function public.enable_coach_role() from public, anon, authenticated;

commit;
