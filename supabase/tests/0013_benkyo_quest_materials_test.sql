-- 0013：教材と、予定への書き込み
begin;
insert into auth.users (id, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000013', '{"username":"bq_v3"}'),
  ('bbbbbbbb-0000-0000-0000-000000000013', '{"username":"bq_v3b"}');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000013', true);
do $$
declare v int;
begin
  insert into public.bq_subjects (id, user_id, name, weakness, kind)
  values ('11111111-0000-0000-0000-000000000013', 'aaaaaaaa-0000-0000-0000-000000000013', '数学', 3, 'time');
  insert into public.bq_materials (id, user_id, subject_id, name, total)
  values ('44444444-0000-0000-0000-000000000013', 'aaaaaaaa-0000-0000-0000-000000000013', '11111111-0000-0000-0000-000000000013', '青チャート', 300);
  if (select unit from public.bq_materials) <> '問' or (select position from public.bq_materials) <> 0 then raise exception '教材の既定値'; end if;
  begin update public.bq_materials set total = 0; raise exception 'total 0'; exception when check_violation then null; end;
  begin update public.bq_materials set name = ''; raise exception '名前なし'; exception when check_violation then null; end;
  if (select start_position from public.bq_materials) <> 0 then raise exception '出発点の既定値'; end if;
  begin update public.bq_materials set start_position = -1; raise exception '出発点が負'; exception when check_violation then null; end;

  v := public.bq_save_plan('{"week_start":"2026-12-14","target_minutes":60,"allocation":{},"overflow_minutes":0,"word_target":0}', null,
    '[{"id":"33333333-0000-0000-0000-000000000031","date":"2026-12-15","start_min":1020,"end_min":1080,"subject_id":"11111111-0000-0000-0000-000000000013","kind":"normal","status":"planned","pinned":true,"note":"例題だけ","material_id":"44444444-0000-0000-0000-000000000013","range_from":121,"range_to":135}]',
    '{}', '[]');
  if (select row(note, material_id::text, range_from, range_to)::text from public.bq_blocks where id = '33333333-0000-0000-0000-000000000031')
     <> row('例題だけ', '44444444-0000-0000-0000-000000000013', 121, 135)::text then raise exception '書き込みが保存されない'; end if;
  -- 書き込みを送らない保存（古いアプリ）でも消えない
  v := public.bq_save_plan('{"week_start":"2026-12-14","target_minutes":60,"allocation":{},"overflow_minutes":0,"word_target":0}', v,
    '[{"id":"33333333-0000-0000-0000-000000000031","date":"2026-12-15","start_min":1020,"end_min":1080,"subject_id":"11111111-0000-0000-0000-000000000013","kind":"normal","status":"cleared"}]',
    '{}', '[]');
  if (select range_to from public.bq_blocks where id = '33333333-0000-0000-0000-000000000031') <> 135 then raise exception '古い保存で書き込みが消えた'; end if;
  -- 書き込みを消せる
  v := public.bq_save_plan('{"week_start":"2026-12-14","target_minutes":60,"allocation":{},"overflow_minutes":0,"word_target":0}', v,
    '[{"id":"33333333-0000-0000-0000-000000000031","date":"2026-12-15","start_min":1020,"end_min":1080,"subject_id":"11111111-0000-0000-0000-000000000013","kind":"normal","status":"cleared","note":"","material_id":null,"range_from":null,"range_to":null}]',
    '{}', '[]');
  if (select material_id from public.bq_blocks where id = '33333333-0000-0000-0000-000000000031') is not null then raise exception '書き込みが消せない'; end if;
  -- 教材を消すと、予定の教材は空になる
  update public.bq_blocks set material_id = '44444444-0000-0000-0000-000000000013';
  delete from public.bq_materials;
  if (select material_id from public.bq_blocks where id = '33333333-0000-0000-0000-000000000031') is not null then raise exception 'set null されない'; end if;
end $$;
-- B には A の教材が見えない
insert into public.bq_materials (user_id, subject_id, name, total) values ('aaaaaaaa-0000-0000-0000-000000000013', '11111111-0000-0000-0000-000000000013', 'x', 10);
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000013', true);
do $$ begin if (select count(*) from public.bq_materials) <> 0 then raise exception 'B に見える'; end if; end $$;
rollback;
\echo '0013 bq materials: OK'
