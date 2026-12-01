begin;

-- Keep the original RPC during rolling deployments; newer clients supply the
-- complete sort key so two notifications created together cannot be skipped.
create function public.list_app_notifications_page(
  p_before timestamptz default null,
  p_before_id uuid default null,
  p_limit integer default 30
)
returns table(notification_id uuid,category text,notification_type text,title text,body text,target_type text,target_id text,target_path text,actor_name text,created_at timestamptz,updated_at timestamptz,read_at timestamptz)
language sql stable security definer set search_path='' as $$
  select notice.id,notice.category,notice.notification_type,notice.title,notice.body,notice.target_type,notice.target_id,notice.target_path,notice.actor_name,notice.created_at,notice.updated_at,notice.read_at
  from public.app_notifications notice left join public.notification_preferences pref on pref.user_id=notice.user_id
  where notice.user_id=auth.uid() and notice.dismissed_at is null and case notice.category
    when 'training' then coalesce(pref.training_enabled,true) when 'coaching' then coalesce(pref.coaching_enabled,true)
    when 'social' then coalesce(pref.social_enabled,true) when 'awards' then coalesce(pref.awards_enabled,true) else false end
    and (p_before is null or (notice.created_at,notice.id)<(p_before,p_before_id))
  order by notice.created_at desc,notice.id desc limit greatest(1,least(coalesce(p_limit,30),50));
$$;

revoke all on function public.list_app_notifications_page(timestamptz,uuid,integer) from public,anon;
grant execute on function public.list_app_notifications_page(timestamptz,uuid,integer) to authenticated;

commit;
