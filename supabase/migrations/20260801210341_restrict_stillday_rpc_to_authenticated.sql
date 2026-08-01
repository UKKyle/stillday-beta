revoke execute on function public.stillday_is_member(uuid) from anon;
revoke execute on function public.stillday_create_planner(jsonb, text) from anon;
revoke execute on function public.stillday_create_invite(uuid) from anon;
revoke execute on function public.stillday_redeem_invite(text, text) from anon;
revoke execute on function public.stillday_apply_snapshot(uuid, uuid, bigint, jsonb) from anon;
revoke execute on function public.stillday_leave_planner(uuid) from anon;
revoke execute on function public.stillday_stop_sharing(uuid) from anon;
