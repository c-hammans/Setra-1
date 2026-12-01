-- Disposable database only. Confirm the owner-scoped non-ID export cursors.
begin;
insert into auth.users(id,email) values
  ('82000000-0000-4000-8000-000000000001','export-reader@example.invalid'),
  ('82000000-0000-4000-8000-000000000002','export-stranger@example.invalid');
insert into public.user_usage_days(user_id,local_date,timezone)
select uid,day,'UTC' from
  (values ('82000000-0000-4000-8000-000000000001'::uuid),('82000000-0000-4000-8000-000000000002'::uuid)) users(uid),
  (values ('2026-11-28'::date),('2026-11-29'::date),('2026-11-30'::date)) days(day);
insert into public.account_deletion_requests(user_id) values
  ('82000000-0000-4000-8000-000000000001'),('82000000-0000-4000-8000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','82000000-0000-4000-8000-000000000001',true);
do $$
declare
  cursor_day date;
begin
  select local_date into cursor_day from public.user_usage_days
    where user_id=auth.uid() order by local_date limit 1;
  if cursor_day is distinct from '2026-11-28'::date or
    (select count(*) from public.user_usage_days where user_id=auth.uid() and local_date>cursor_day)<>2 then
    raise exception 'Usage-day export failed to page';
  end if;
  if (select count(*) from (select * from public.account_deletion_requests where user_id=auth.uid() order by user_id) own)<>1 then
    raise exception 'Own deletion request did not export';
  end if;
  if (select count(*) from public.user_usage_days)<>3 or (select count(*) from public.account_deletion_requests)<>1 then
    raise exception 'Other account data visible';
  end if;
end;
$$;
rollback;
