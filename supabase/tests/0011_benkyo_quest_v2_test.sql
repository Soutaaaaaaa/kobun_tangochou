-- 0011：科目の週◯時間・メモ、配分の決め方、すきま時間、📌固定
begin;
insert into auth.users (id, raw_user_meta_data) values ('aaaaaaaa-0000-0000-0000-000000000011', '{"username":"bq_v2"}');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000011', true);
do $$
declare v int;
begin
  -- 既定値（古いアプリは新しい列を送らない）
  insert into public.bq_settings (user_id) values ('aaaaaaaa-0000-0000-0000-000000000011');
  if (select allocation_mode from public.bq_settings) <> 'auto' then raise exception 'allocation_mode の既定が auto でない'; end if;
  if (select gap_word_minutes from public.bq_settings) <> 60 then raise exception 'gap_word_minutes の既定が60でない'; end if;
  insert into public.bq_subjects (id, user_id, name, weakness, kind)
  values ('11111111-0000-0000-0000-000000000011', 'aaaaaaaa-0000-0000-0000-000000000011', '数学', 3, 'time');
  if (select note from public.bq_subjects) <> '' or (select weekly_minutes from public.bq_subjects) is not null then raise exception '科目の既定値が違う'; end if;
  update public.bq_subjects set weekly_minutes = 360, note = '青チャート ⅡB';
  -- 範囲外は断る
  begin update public.bq_settings set allocation_mode = 'x'; raise exception 'allocation_mode に x が入った'; exception when check_violation then null; end;
  begin update public.bq_settings set gap_word_minutes = 601; raise exception 'gap が601'; exception when check_violation then null; end;
  begin update public.bq_subjects set weekly_minutes = -30; raise exception '負の時間'; exception when check_violation then null; end;
  begin update public.bq_subjects set note = repeat('あ', 41); raise exception '41文字のメモ'; exception when check_violation then null; end;

  -- bq_save_plan：pinned を保存できる。送らなければ false
  v := public.bq_save_plan('{"week_start":"2026-12-14","target_minutes":60,"allocation":{},"overflow_minutes":0,"word_target":0}', null,
    '[{"id":"33333333-0000-0000-0000-000000000011","date":"2026-12-15","start_min":1020,"end_min":1050,"subject_id":"11111111-0000-0000-0000-000000000011","kind":"normal","status":"planned","pinned":true},
      {"id":"33333333-0000-0000-0000-000000000012","date":"2026-12-15","start_min":1080,"end_min":1110,"subject_id":"11111111-0000-0000-0000-000000000011","kind":"normal","status":"planned"}]',
    '{}', '[]');
  if not (select pinned from public.bq_blocks where id = '33333333-0000-0000-0000-000000000011') then raise exception 'pinned が保存されない'; end if;
  if (select pinned from public.bq_blocks where id = '33333333-0000-0000-0000-000000000012') then raise exception '送らない pinned が true'; end if;
  -- 更新で外せる
  v := public.bq_save_plan('{"week_start":"2026-12-14","target_minutes":60,"allocation":{},"overflow_minutes":0,"word_target":0}', v,
    '[{"id":"33333333-0000-0000-0000-000000000011","date":"2026-12-16","start_min":1020,"end_min":1050,"subject_id":"11111111-0000-0000-0000-000000000011","kind":"normal","status":"planned","pinned":false}]',
    '{}', '[]');
  if (select pinned from public.bq_blocks where id = '33333333-0000-0000-0000-000000000011') then raise exception 'pinned が外れない'; end if;
  if v <> 2 then raise exception '版が2でない'; end if;
end $$;
rollback;
\echo '0011 bq v2: OK'
