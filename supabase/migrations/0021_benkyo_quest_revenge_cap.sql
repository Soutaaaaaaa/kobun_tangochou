-- 勉強クエスト：できなかった予定（リベンジ）の置き直しを軽くする
-- ・1日に入れるリベンジの上限（設定。null＝上限なし、初期値60分）
-- ・上限などで今週に入りきらなかったリベンジは「あきらめた分」として週に記録し、目標から外す
-- 足すだけ・何度実行しても同じ

alter table public.bq_settings add column if not exists revenge_daily_max int default 60;
do $$ begin
  alter table public.bq_settings add constraint bq_settings_revenge_daily_max_check check (revenge_daily_max is null or revenge_daily_max between 15 and 600);
exception when duplicate_object then null; end $$;

alter table public.bq_weeks add column if not exists gave_up jsonb not null default '{}'::jsonb;
do $$ begin
  alter table public.bq_weeks add constraint bq_weeks_gave_up_check check (jsonb_typeof(gave_up) = 'object');
exception when duplicate_object then null; end $$;

create or replace function public.bq_save_plan(p_week jsonb, p_base_version int, p_blocks jsonb, p_delete uuid[], p_quests jsonb)
returns int
language plpgsql
security invoker
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  ws date := (p_week->>'week_start')::date;
  cur int;
begin
  if uid is null then raise exception 'not authenticated'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text || ':' || ws::text, 0));
  select version into cur from public.bq_weeks where user_id = uid and week_start = ws;
  if cur is distinct from p_base_version then
    raise exception 'bq_plan_conflict: base % but now %', p_base_version, cur;
  end if;

  insert into public.bq_weeks (user_id, week_start, target_minutes, allocation, overflow_minutes, word_target, adjust, gave_up, version)
  values (uid, ws, (p_week->>'target_minutes')::int, coalesce(p_week->'allocation', '{}'::jsonb),
          (p_week->>'overflow_minutes')::int, (p_week->>'word_target')::int, coalesce(p_week->'adjust', '{}'::jsonb), coalesce(p_week->'gave_up', '{}'::jsonb), coalesce(cur, 0) + 1)
  on conflict (user_id, week_start) do update set
    target_minutes = excluded.target_minutes, allocation = excluded.allocation,
    overflow_minutes = excluded.overflow_minutes, word_target = excluded.word_target,
    adjust = excluded.adjust, version = excluded.version,
    -- あきらめた分は、送られてきたときだけ書く（送らない古いアプリでは、そのままにする）
    gave_up = case when p_week ? 'gave_up' then excluded.gave_up else public.bq_weeks.gave_up end;

  delete from public.bq_blocks where user_id = uid and id = any(coalesce(p_delete, '{}'));
  insert into public.bq_blocks (id, user_id, date, start_min, end_min, subject_id, kind, status, week_start, pinned, note, material_id, range_from, range_to)
  select (b->>'id')::uuid, uid, (b->>'date')::date, (b->>'start_min')::int, (b->>'end_min')::int,
         (b->>'subject_id')::uuid, b->>'kind', b->>'status', ws, coalesce((b->>'pinned')::boolean, false),
         coalesce(b->>'note', ''), (b->>'material_id')::uuid, (b->>'range_from')::int, (b->>'range_to')::int
  from jsonb_array_elements(coalesce(p_blocks, '[]'::jsonb)) b
  on conflict (id) do update set
    date = excluded.date, start_min = excluded.start_min, end_min = excluded.end_min, subject_id = excluded.subject_id,
    kind = excluded.kind, status = excluded.status, week_start = excluded.week_start;
  -- 📌・書き込みは、送られてきたときだけ書く（送らない古いアプリでは、そのままにする）
  update public.bq_blocks t set
    pinned = case when b ? 'pinned' then (b->>'pinned')::boolean else t.pinned end,
    note = case when b ? 'note' then coalesce(b->>'note', '') else t.note end,
    material_id = case when b ? 'material_id' then (b->>'material_id')::uuid else t.material_id end,
    range_from = case when b ? 'range_from' then (b->>'range_from')::int else t.range_from end,
    range_to = case when b ? 'range_to' then (b->>'range_to')::int else t.range_to end
  from jsonb_array_elements(coalesce(p_blocks, '[]'::jsonb)) b
  where t.user_id = uid and t.id = (b->>'id')::uuid and b ?| array['pinned', 'note', 'material_id', 'range_from', 'range_to'];

  delete from public.bq_word_quests where user_id = uid and date between ws and ws + 6;
  insert into public.bq_word_quests (user_id, date, target, deadline)
  select uid, (q->>'date')::date, (q->>'target')::int, (q->>'deadline')::int
  from jsonb_array_elements(coalesce(p_quests, '[]'::jsonb)) q;

  return coalesce(cur, 0) + 1;
end;
$$;
revoke all on function public.bq_save_plan(jsonb, int, jsonb, uuid[], jsonb) from public, anon;
grant execute on function public.bq_save_plan(jsonb, int, jsonb, uuid[], jsonb) to authenticated;

notify pgrst, 'reload schema';
