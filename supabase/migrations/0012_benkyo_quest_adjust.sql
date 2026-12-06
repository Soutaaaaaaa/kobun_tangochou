-- 勉強クエスト：週の表で足した・消した・科目を変えた分（adjust）を週に持たせる。
-- あわせて、pinned を送らない古いアプリが保存しても📌が外れないようにする。足すだけ・何度実行しても同じ。

alter table public.bq_weeks add column if not exists adjust jsonb not null default '{}'::jsonb;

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

  insert into public.bq_weeks (user_id, week_start, target_minutes, allocation, overflow_minutes, word_target, adjust, version)
  values (uid, ws, (p_week->>'target_minutes')::int, coalesce(p_week->'allocation', '{}'::jsonb),
          (p_week->>'overflow_minutes')::int, (p_week->>'word_target')::int, coalesce(p_week->'adjust', '{}'::jsonb), coalesce(cur, 0) + 1)
  on conflict (user_id, week_start) do update set
    target_minutes = excluded.target_minutes, allocation = excluded.allocation,
    overflow_minutes = excluded.overflow_minutes, word_target = excluded.word_target,
    adjust = excluded.adjust, version = excluded.version;

  delete from public.bq_blocks where user_id = uid and id = any(coalesce(p_delete, '{}'));
  insert into public.bq_blocks (id, user_id, date, start_min, end_min, subject_id, kind, status, week_start, pinned)
  select (b->>'id')::uuid, uid, (b->>'date')::date, (b->>'start_min')::int, (b->>'end_min')::int,
         (b->>'subject_id')::uuid, b->>'kind', b->>'status', ws, coalesce((b->>'pinned')::boolean, false)
  from jsonb_array_elements(coalesce(p_blocks, '[]'::jsonb)) b
  on conflict (id) do update set
    date = excluded.date, start_min = excluded.start_min, end_min = excluded.end_min, subject_id = excluded.subject_id,
    kind = excluded.kind, status = excluded.status, week_start = excluded.week_start;
  -- pinned は送られてきたときだけ書く（送らない古いアプリでは📌をそのままにする）
  update public.bq_blocks t set pinned = (b->>'pinned')::boolean
  from jsonb_array_elements(coalesce(p_blocks, '[]'::jsonb)) b
  where t.user_id = uid and t.id = (b->>'id')::uuid and b ? 'pinned';

  delete from public.bq_word_quests where user_id = uid and date between ws and ws + 6;
  insert into public.bq_word_quests (user_id, date, target, deadline)
  select uid, (q->>'date')::date, (q->>'target')::int, (q->>'deadline')::int
  from jsonb_array_elements(coalesce(p_quests, '[]'::jsonb)) q;

  return coalesce(cur, 0) + 1;
end;
$$;
revoke all on function public.bq_save_plan(jsonb, int, jsonb, uuid[], jsonb) from public, anon;
grant execute on function public.bq_save_plan(jsonb, int, jsonb, uuid[], jsonb) to authenticated;
