-- 0023：過去問の点数（満点・目標点）
begin;
insert into auth.users (id, raw_user_meta_data) values ('aaaaaaaa-0000-0000-0000-000000000023', '{"username":"bq_ps"}');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000023', true);
do $$
begin
  insert into public.bq_subjects (id, user_id, name, weakness, kind) values ('11111111-0000-0000-0000-000000000023', 'aaaaaaaa-0000-0000-0000-000000000023', '数学', 3, 'time');
  insert into public.bq_materials (id, user_id, subject_id, name, unit, total, items)
    values ('22222222-0000-0000-0000-000000000023', 'aaaaaaaa-0000-0000-0000-000000000023', '11111111-0000-0000-0000-000000000023', '赤本', '回', 1,
            '[{"no":1,"label":"2024","done":true,"setAt":null,"score":142,"max":200,"scoredAt":"2026-12-08T00:00:00Z"}]');
  if (select row(score_max, score_target)::text from public.bq_materials) <> row(null::int, null::int)::text then raise exception '初期値'; end if;
  update public.bq_materials set score_max = 200, score_target = 140;
  begin update public.bq_materials set score_max = 0; raise exception '満点0'; exception when check_violation then null; end;
  begin update public.bq_materials set score_target = -1; raise exception '負の目標'; exception when check_violation then null; end;
end $$;
select '0023 past scores: OK';
rollback;
