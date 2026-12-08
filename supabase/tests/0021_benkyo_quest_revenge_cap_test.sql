-- 0021：リベンジの1日の上限と、あきらめた分
begin;
insert into auth.users (id, raw_user_meta_data) values ('aaaaaaaa-0000-0000-0000-000000000021', '{"username":"bq_rc"}');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000021', true);
do $$
declare v int;
begin
  insert into public.bq_settings (user_id) values ('aaaaaaaa-0000-0000-0000-000000000021');
  if (select revenge_daily_max from public.bq_settings) <> 60 then raise exception '上限の初期値'; end if;
  update public.bq_settings set revenge_daily_max = null;
  update public.bq_settings set revenge_daily_max = 120;
  begin update public.bq_settings set revenge_daily_max = 5; raise exception '小さすぎる上限'; exception when check_violation then null; end;

  v := public.bq_save_plan('{"week_start":"2026-12-14","target_minutes":60,"allocation":{},"overflow_minutes":0,"word_target":0,"gave_up":{"m":90}}', null, '[]', '{}', '[]');
  if (select gave_up from public.bq_weeks) <> '{"m":90}'::jsonb then raise exception 'あきらめた分が保存されない'; end if;
  -- 送らない古いアプリの保存では消えない
  v := public.bq_save_plan('{"week_start":"2026-12-14","target_minutes":60,"allocation":{},"overflow_minutes":0,"word_target":0}', v, '[]', '{}', '[]');
  if (select gave_up from public.bq_weeks) <> '{"m":90}'::jsonb then raise exception '古い保存であきらめた分が消えた'; end if;
  v := public.bq_save_plan('{"week_start":"2026-12-14","target_minutes":60,"allocation":{},"overflow_minutes":0,"word_target":0,"gave_up":{}}', v, '[]', '{}', '[]');
  if (select gave_up from public.bq_weeks) <> '{}'::jsonb then raise exception 'あきらめた分を空にできない'; end if;
end $$;
select '0021 revenge cap: OK';
rollback;
