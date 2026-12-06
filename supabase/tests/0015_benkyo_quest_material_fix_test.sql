-- 0015：「今ここまで」を入れた時刻・ほかの人の教材は使えない・教材ごとの到達点
begin;
insert into auth.users (id, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000015', '{"username":"bq_15a"}'),
  ('bbbbbbbb-0000-0000-0000-000000000015', '{"username":"bq_15b"}');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000015', true);
do $$
declare v int;
begin
  insert into public.bq_subjects (id, user_id, name, weakness, kind)
  values ('11111111-0000-0000-0000-000000000015', 'aaaaaaaa-0000-0000-0000-000000000015', '数学', 3, 'time');
  insert into public.bq_materials (id, user_id, subject_id, name, total, position)
  values ('44444444-0000-0000-0000-000000000015', 'aaaaaaaa-0000-0000-0000-000000000015', '11111111-0000-0000-0000-000000000015', '青チャート', 300, 100);
  if (select position_set_at from public.bq_materials) is not null then raise exception '既定は空'; end if;
  -- 12/15 17:00〜18:00 に 121〜135 をクリア、12/16 に 136〜140 をやりかけ
  v := public.bq_save_plan('{"week_start":"2026-12-14","target_minutes":60,"allocation":{},"overflow_minutes":0,"word_target":0}', null,
    '[{"id":"33333333-0000-0000-0000-000000000151","date":"2026-12-15","start_min":1020,"end_min":1080,"subject_id":"11111111-0000-0000-0000-000000000015","kind":"normal","status":"cleared","material_id":"44444444-0000-0000-0000-000000000015","range_from":121,"range_to":135},
      {"id":"33333333-0000-0000-0000-000000000152","date":"2026-12-16","start_min":1020,"end_min":1080,"subject_id":"11111111-0000-0000-0000-000000000015","kind":"normal","status":"partial","material_id":"44444444-0000-0000-0000-000000000015","range_from":136,"range_to":140}]',
    '{}', '[]');
  if (select row(material_id::text, range_to)::text from public.bq_material_reached()) <> row('44444444-0000-0000-0000-000000000015', 135)::text then raise exception '到達点'; end if;
  -- クリアのあと（12/15 18:00 JST より後）に「今ここまで」を入れ直したら、それより前のクリアは数えない
  update public.bq_materials set position = 128, position_set_at = '2026-12-15 18:30+09';
  if exists (select 1 from public.bq_material_reached()) then raise exception '入れ直した前のクリアが数えられた'; end if;
  update public.bq_materials set position_set_at = '2026-12-15 17:30+09';
  if (select range_to from public.bq_material_reached()) <> 135 then raise exception '入れ直した後のクリアが数えられない'; end if;
end $$;
-- B は A の教材を自分の予定につなげられない
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000015', true);
do $$
begin
  insert into public.bq_subjects (id, user_id, name, weakness, kind)
  values ('22222222-0000-0000-0000-000000000015', 'bbbbbbbb-0000-0000-0000-000000000015', '数学', 3, 'time');
  begin
    perform public.bq_save_plan('{"week_start":"2026-12-14","target_minutes":60,"allocation":{},"overflow_minutes":0,"word_target":0}', null,
      '[{"id":"33333333-0000-0000-0000-000000000153","date":"2026-12-15","start_min":1020,"end_min":1080,"subject_id":"22222222-0000-0000-0000-000000000015","kind":"normal","status":"planned","material_id":"44444444-0000-0000-0000-000000000015"}]',
      '{}', '[]');
    raise exception 'ほかの人の教材につなげられた';
  exception when foreign_key_violation then null;
  end;
  if exists (select 1 from public.bq_material_reached()) then raise exception 'B に A の到達点が見える'; end if;
end $$;
-- 教材を消すと、予定の教材は空になる（user_id は残る）
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000015', true);
do $$
begin
  delete from public.bq_materials;
  if (select count(*) from public.bq_blocks where user_id = 'aaaaaaaa-0000-0000-0000-000000000015' and material_id is null) <> 2 then raise exception 'set null されない'; end if;
end $$;
rollback;
\echo '0015 bq material fix: OK'
