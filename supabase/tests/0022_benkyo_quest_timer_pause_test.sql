-- 0022：タイマーの一時停止
begin;
insert into auth.users (id, raw_user_meta_data) values ('aaaaaaaa-0000-0000-0000-000000000022', '{"username":"bq_tp"}');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000022', true);
do $$
begin
  insert into public.bq_subjects (id, user_id, name, weakness, kind) values ('11111111-0000-0000-0000-000000000022', 'aaaaaaaa-0000-0000-0000-000000000022', '数学', 3, 'time');
  insert into public.bq_active_timer (user_id, subject_id, started_at) values ('aaaaaaaa-0000-0000-0000-000000000022', '11111111-0000-0000-0000-000000000022', now());
  if (select row(paused_at, paused_ms)::text from public.bq_active_timer) <> row(null::timestamptz, 0::bigint)::text then raise exception '初期値'; end if;
  update public.bq_active_timer set paused_at = now(), paused_ms = 60000;
  begin update public.bq_active_timer set paused_ms = -1; raise exception '負の停止時間'; exception when check_violation then null; end;
end $$;
select '0022 timer pause: OK';
rollback;
