-- 0012：週の表での増減（adjust）を保存する。pinned を送らない古いアプリでも📌は外れない
begin;
insert into auth.users (id, raw_user_meta_data) values ('aaaaaaaa-0000-0000-0000-000000000012', '{"username":"bq_v2b"}');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000012', true);
do $$
declare v int;
begin
  insert into public.bq_subjects (id, user_id, name, weakness, kind)
  values ('11111111-0000-0000-0000-000000000012', 'aaaaaaaa-0000-0000-0000-000000000012', '数学', 3, 'time');
  v := public.bq_save_plan('{"week_start":"2026-12-14","target_minutes":60,"allocation":{},"overflow_minutes":0,"word_target":0,"adjust":{"x":-30}}', null,
    '[{"id":"33333333-0000-0000-0000-000000000021","date":"2026-12-15","start_min":1020,"end_min":1050,"subject_id":"11111111-0000-0000-0000-000000000012","kind":"normal","status":"planned","pinned":true}]',
    '{}', '[]');
  if (select adjust from public.bq_weeks where week_start = '2026-12-14') <> '{"x":-30}'::jsonb then raise exception 'adjust が保存されない'; end if;
  -- 古いアプリ：adjust も pinned も送らない → adjust は {}、📌はそのまま
  v := public.bq_save_plan('{"week_start":"2026-12-14","target_minutes":60,"allocation":{},"overflow_minutes":0,"word_target":0}', v,
    '[{"id":"33333333-0000-0000-0000-000000000021","date":"2026-12-15","start_min":1020,"end_min":1050,"subject_id":"11111111-0000-0000-0000-000000000012","kind":"normal","status":"cleared"}]',
    '{}', '[]');
  if not (select pinned from public.bq_blocks where id = '33333333-0000-0000-0000-000000000021') then raise exception '古いアプリの保存で📌が外れた'; end if;
  if (select adjust from public.bq_weeks where week_start = '2026-12-14') <> '{}'::jsonb then raise exception 'adjust の既定が {} でない'; end if;
  -- 新しい予定で pinned を送らなければ false
  v := public.bq_save_plan('{"week_start":"2026-12-14","target_minutes":60,"allocation":{},"overflow_minutes":0,"word_target":0}', v,
    '[{"id":"33333333-0000-0000-0000-000000000022","date":"2026-12-16","start_min":1020,"end_min":1050,"subject_id":"11111111-0000-0000-0000-000000000012","kind":"normal","status":"planned"}]',
    '{}', '[]');
  if (select pinned from public.bq_blocks where id = '33333333-0000-0000-0000-000000000022') then raise exception '新しい予定が📌になった'; end if;
end $$;
rollback;
\echo '0012 bq adjust: OK'
