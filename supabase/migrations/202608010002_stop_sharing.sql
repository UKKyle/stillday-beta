create or replace function public.stillday_stop_sharing(target_planner_id uuid) returns void language plpgsql security definer set search_path='' as $$begin delete from public.stillday_planners where id=target_planner_id and owner_user_id=auth.uid();if not found then raise exception 'Not allowed';end if;end$$;
revoke all on function public.stillday_stop_sharing(uuid) from public;
grant execute on function public.stillday_stop_sharing(uuid) to authenticated;
