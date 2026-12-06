-- 勉強クエスト（bq_）のテスト。失敗は raise exception で止める
begin;
insert into auth.users (id, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '{"username":"bq_user_a"}'),
  ('bbbbbbbb-0000-0000-0000-000000000002', '{"username":"bq_user_b"}');

-- A として科目を作る
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
insert into public.bq_subjects (id, user_id, name, weakness, color, active, sort, kind)
values ('11111111-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '数学', 4, '#ff6b57', true, 0, 'time');
insert into public.bq_blocks (id, user_id, date, start_min, end_min, subject_id, kind, status, week_start)
values ('22222222-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '2026-12-10', 1020, 1080,
        '11111111-0000-0000-0000-000000000001', 'normal', 'planned', '2026-12-07');

-- B からは見えない
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000002', true);
do $$ begin
  if (select count(*) from public.bq_subjects) <> 0 then raise exception 'B が A の科目を見られる'; end if;
  if (select count(*) from public.bq_blocks) <> 0 then raise exception 'B が A の予定を見られる'; end if;
end $$;

-- B は A の user_id で書けない
do $$ begin
  begin
    insert into public.bq_subjects (user_id, name, weakness, color, active, sort, kind)
    values ('aaaaaaaa-0000-0000-0000-000000000001', '乗っ取り', 3, '#fff', true, 0, 'time');
    raise exception 'B が A として書けてしまった';
  exception when insufficient_privilege then null;
  end;
end $$;

-- A：単語の科目は1つまで
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
insert into public.bq_subjects (user_id, name, weakness, color, active, sort, kind, weekly_word_target)
values ('aaaaaaaa-0000-0000-0000-000000000001', '古文単語', 3, '#ffd23f', true, 1, 'words', 280);
do $$ begin
  begin
    insert into public.bq_subjects (user_id, name, weakness, color, active, sort, kind)
    values ('aaaaaaaa-0000-0000-0000-000000000001', '古文単語2', 3, '#ffd23f', true, 2, 'words');
    raise exception '単語の科目が2つ作れてしまった';
  exception when unique_violation then null;
  end;
end $$;

-- 解答数は日本時間の日付で分かれる（UTC 14:30 = JST 23:30、UTC 15:10 = JST 翌0:10）
reset role;
insert into public.study_logs (user_id, word_no, correct, mode, created_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 1, true, 'quiz', '2026-12-10 14:30:00+00'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 2, false, 'quiz', '2026-12-10 15:10:00+00'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 3, true, 'card', '2026-12-10 16:00:00+00'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 4, true, 'quiz', '2026-12-10 16:00:00+00');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
do $$ begin
  if (select answers from public.bq_word_counts where day = '2026-12-10') is distinct from 1 then raise exception '12/10 の解答数が違う'; end if;
  if (select answers from public.bq_word_counts where day = '2026-12-11') is distinct from 2 then raise exception '12/11 の解答数が違う'; end if;
  if (select count(*) from public.bq_word_counts) <> 2 then raise exception '他人の解答が見えている'; end if;
end $$;

-- 予定の時間を動かすと、通知済みの記録が消える
reset role;
insert into public.bq_notification_log (ref, kind) values ('22222222-0000-0000-0000-000000000001', 'start');
update public.bq_blocks set status = 'cleared' where id = '22222222-0000-0000-0000-000000000001';
do $$ begin
  if (select count(*) from public.bq_notification_log) <> 1 then raise exception '状態だけの変更で通知記録が消えた'; end if;
end $$;
set local role authenticated;
update public.bq_blocks set start_min = 1080, end_min = 1140 where id = '22222222-0000-0000-0000-000000000001';
reset role;
do $$ begin
  if (select count(*) from public.bq_notification_log) <> 0 then raise exception '時間を動かしても通知記録が残った'; end if;
end $$;

-- 通知記録はログインユーザーからは触れない
set local role authenticated;
do $$ begin
  begin
    perform 1 from public.bq_notification_log;
    if found then raise exception 'ログインユーザーが通知記録を読めた'; end if;
  exception when insufficient_privilege then null;
  end;
end $$;
rollback;
select 'bq tests passed' as result;

-- 週の計画は bq_save_plan で丸ごと1回に保存する（途中で切れない・2台同時でも重ならない）
begin;
insert into auth.users (id, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '{"username":"bq_user_a"}'),
  ('bbbbbbbb-0000-0000-0000-000000000002', '{"username":"bq_user_b"}');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true);
insert into public.bq_subjects (id, user_id, name, weakness, color, active, sort, kind)
values ('11111111-0000-0000-0000-000000000009', 'aaaaaaaa-0000-0000-0000-000000000001', '英語', 3, '#fff', true, 0, 'time');
do $$
declare
  wk jsonb := '{"week_start":"2026-12-14","target_minutes":120,"allocation":{"a":120},"overflow_minutes":0,"word_target":280}';
  b1 jsonb := '[{"id":"33333333-0000-0000-0000-000000000001","date":"2026-12-15","start_min":1020,"end_min":1080,"subject_id":"11111111-0000-0000-0000-000000000009","kind":"normal","status":"planned"}]';
  b2 jsonb := '[{"id":"33333333-0000-0000-0000-000000000002","date":"2026-12-15","start_min":1020,"end_min":1080,"subject_id":"11111111-0000-0000-0000-000000000009","kind":"normal","status":"planned"}]';
  q jsonb := '[{"date":"2026-12-15","target":40,"deadline":1260}]';
  v int;
begin
  v := public.bq_save_plan(wk, null, b1, '{}', q);
  if v <> 1 then raise exception '初回の版が1でない: %', v; end if;
  -- 2台目：まだ週がない前提で作った計画は、競合として断られ、何も書かれない
  begin
    perform public.bq_save_plan(wk, null, b2, '{}', q);
    raise exception '古い前提の保存が通ってしまった';
  exception when others then
    if sqlerrm not like '%bq_plan_conflict%' then raise; end if;
  end;
  if (select count(*) from public.bq_blocks where week_start = '2026-12-14') <> 1 then raise exception '予定が重なった'; end if;
  -- 途中でエラーになったら、週も予定も元のまま（版も上がらない）
  begin
    perform public.bq_save_plan(wk || '{"target_minutes":999}', 1,
      '[{"id":"33333333-0000-0000-0000-000000000003","date":"2026-12-16","start_min":1080,"end_min":1020,"subject_id":"11111111-0000-0000-0000-000000000009","kind":"normal","status":"planned"}]',
      array['33333333-0000-0000-0000-000000000001'::uuid], q);
    raise exception '不正な予定が保存された';
  exception when check_violation then null;
  end;
  if (select target_minutes from public.bq_weeks where week_start = '2026-12-14') <> 120 then raise exception '週だけ書き換わった'; end if;
  if not exists (select 1 from public.bq_blocks where id = '33333333-0000-0000-0000-000000000001') then raise exception '予定だけ消えた'; end if;
  -- 正しい版なら、消す・足す・単語クエストの入れ替えが1回で済む
  v := public.bq_save_plan(wk, 1, b2, array['33333333-0000-0000-0000-000000000001'::uuid], '[{"date":"2026-12-16","target":50,"deadline":1260}]');
  if v <> 2 then raise exception '版が2でない: %', v; end if;
  if (select array_agg(id::text) from public.bq_blocks where week_start = '2026-12-14') <> array['33333333-0000-0000-0000-000000000002'] then raise exception '予定の入れ替えが違う'; end if;
  if (select count(*) from public.bq_word_quests where date between '2026-12-14' and '2026-12-20') <> 1 then raise exception '単語クエストが入れ替わっていない'; end if;
end $$;
-- B は A の週を書けない（自分の行として書かれるだけ）
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000002', true);
do $$ begin
  if (select count(*) from public.bq_weeks) <> 0 then raise exception 'B に A の週が見える'; end if;
end $$;
rollback;
\echo 'bq_save_plan: OK'

-- 通知の仕組み（service_role）が全員の解答数を読める
reset role;
set role service_role;
select count(*) from public.bq_word_counts;
reset role;
\echo 'service_role が bq_word_counts を読める: OK'
