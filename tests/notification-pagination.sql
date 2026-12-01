-- Disposable database only. All fixtures roll back.
begin;
insert into auth.users(id,email) values
  ('81000000-0000-4000-8000-000000000001','notification-reader@example.invalid'),
  ('81000000-0000-4000-8000-000000000002','notification-stranger@example.invalid');
insert into public.app_notifications(user_id,category,notification_type,title,dedupe_key,created_at)
select '81000000-0000-4000-8000-000000000001','coaching','audit','Fixture',n::text,'2026-11-29T20:00:00Z'
from generate_series(1,5) n;
insert into public.app_notifications(user_id,category,notification_type,title,dedupe_key,created_at)
values ('81000000-0000-4000-8000-000000000002','coaching','audit','Someone else','other','2026-11-29T20:00:00Z');

set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true);
do $$
declare
  first_page uuid[];
  second_page uuid[];
  third_page uuid[];
begin
  select array_agg(notification_id order by notification_id desc) into first_page
  from public.list_app_notifications_page(null,null,2);
  select array_agg(notification_id order by notification_id desc) into second_page
  from public.list_app_notifications_page('2026-11-29T20:00:00Z',first_page[2],2);
  select array_agg(notification_id order by notification_id desc) into third_page
  from public.list_app_notifications_page('2026-11-29T20:00:00Z',second_page[2],2);
  if cardinality(first_page) is distinct from 2 or cardinality(second_page) is distinct from 2
    or cardinality(third_page) is distinct from 1 or first_page && second_page
    or (first_page || second_page) && third_page then raise exception 'Repeated or missing tied notification';end if;
  if exists(select 1 from public.list_app_notifications_page() where title='Someone else') then raise exception 'Other account leaked';end if;
  if has_function_privilege('anon','public.list_app_notifications_page(timestamptz,uuid,integer)','EXECUTE') then raise exception 'Anonymous feed access';end if;
  perform public.dismiss_app_notification(first_page[1]);
  if (select count(*) from public.list_app_notifications_page())<>4 then raise exception 'Dismissed item returned';end if;
end;
$$;
rollback;
