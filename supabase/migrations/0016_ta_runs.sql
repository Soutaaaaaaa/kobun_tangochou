-- タイムアタックのチャレンジを「始めたとき」にサーバーに記録し、結果はその記録に対して送る。
-- ・送られてきた時間が、サーバーで測った経過時間より大幅に短い記録は受け付けない（devtools からの偽の記録を防ぐ）
-- ・日付は始めた日（日本時間）にする（0 時をまたいでも、前の日の単語の結果が次の日のボードに載らない）
-- 何度実行しても問題ありません。

create table if not exists public.ta_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  book text not null check (book in ('kobun400', 'kobun315', 'kanbun')),
  size smallint not null check (size in (10, 20, 40, 100)),
  level text not null check (level in ('easy', 'normal', 'hard', 'insane')),
  started_at timestamptz not null default now(),
  finished boolean not null default false
);
create index if not exists ta_runs_user on public.ta_runs (user_id, started_at desc);

-- 直接は読み書きさせない（下の関数だけを使う）
alter table public.ta_runs enable row level security;

-- チャレンジを始める。返す id を結果を送るときに使う
create or replace function public.start_ta_run(p_book text, p_size integer, p_level text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  rid uuid;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  -- 古い記録は片付ける
  delete from public.ta_runs where user_id = uid and started_at < now() - interval '2 days';
  insert into public.ta_runs (user_id, day, book, size, level)
  values (uid, (now() at time zone 'Asia/Tokyo')::date, p_book, p_size, p_level)
  returning id into rid;
  return rid;
end;
$$;

-- 結果を送る（その日のいちばん良い結果だけを残す。良い＝解除数が多い、同じなら速い）
create or replace function public.finish_ta_run(p_run uuid, p_cleared integer, p_time_ms integer, p_misses integer)
returns public.ta_scores
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  run public.ta_runs;
  elapsed_ms bigint;
  r public.ta_scores;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  update public.ta_runs set finished = true
  where id = p_run and user_id = uid and not finished
  returning * into run;
  if run.id is null then
    raise exception 'unknown or finished run';
  end if;
  elapsed_ms := (extract(epoch from (now() - run.started_at)) * 1000)::bigint;
  -- ありえない記録は受け付けない
  --  ・1 語に 1 秒もかからないことはない
  --  ・始めてから実際に経った時間より 20 秒以上短い時間は申告できない（通信の遅れなどの分の余裕）
  if p_cleared < 0 or p_cleared > run.size or p_misses < 0 or p_time_ms < p_cleared * 1000
     or p_time_ms < elapsed_ms - 20000 then
    raise exception 'invalid score';
  end if;

  insert into public.ta_scores as s (user_id, day, book, size, level, cleared, time_ms, misses, plays, updated_at)
  values (uid, run.day, run.book, run.size, run.level, p_cleared, p_time_ms, p_misses, 1, now())
  on conflict (user_id, day, book, size, level) do update set
    cleared = case when (excluded.cleared, -excluded.time_ms) > (s.cleared, -s.time_ms) then excluded.cleared else s.cleared end,
    time_ms = case when (excluded.cleared, -excluded.time_ms) > (s.cleared, -s.time_ms) then excluded.time_ms else s.time_ms end,
    misses = case when (excluded.cleared, -excluded.time_ms) > (s.cleared, -s.time_ms) then excluded.misses else s.misses end,
    plays = least(s.plays + 1, 32000),
    updated_at = case when (excluded.cleared, -excluded.time_ms) > (s.cleared, -s.time_ms) then now() else s.updated_at end
  returning * into r;
  return r;
end;
$$;

revoke all on function public.start_ta_run(text, integer, text) from public;
grant execute on function public.start_ta_run(text, integer, text) to authenticated;
revoke all on function public.finish_ta_run(uuid, integer, integer, integer) from public;
grant execute on function public.finish_ta_run(uuid, integer, integer, integer) to authenticated;

-- 始めた記録なしで結果を送る古い関数は使えなくする
revoke execute on function public.submit_ta_score(text, integer, text, integer, integer, integer) from authenticated;

notify pgrst, 'reload schema';
