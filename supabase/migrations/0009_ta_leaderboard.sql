-- タイムアタックのチャレンジ（10語・20語…）の結果と、1日ごとのリーダーボード
-- 0001〜0008 のあとに SQL Editor で実行してください。何度実行しても問題ありません。
-- 「日」は日本時間（0時に切り替わる）。同じ日・同じチャレンジでは、いちばん良い結果だけを残す。

create table if not exists public.ta_scores (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,                                     -- 日本時間の日付
  book text not null check (book in ('kobun400', 'kobun315', 'kanbun')),
  size smallint not null check (size in (10, 20, 40, 100)),
  level text not null check (level in ('easy', 'normal', 'hard', 'insane')),
  cleared smallint not null check (cleared >= 0),        -- 解除できた語数
  time_ms integer not null check (time_ms >= 0),         -- かかった時間（ミリ秒）
  misses smallint not null default 0 check (misses >= 0),
  plays smallint not null default 1,                     -- その日に挑戦した回数
  updated_at timestamptz not null default now(),
  primary key (user_id, day, book, size, level),
  check (cleared <= size)
);

create index if not exists ta_scores_board on public.ta_scores (day, book, size, level, cleared desc, time_ms);

alter table public.ta_scores enable row level security;

-- 自分の記録だけ直接読める（ほかの人の記録はリーダーボードの関数で、アカウント名と成績だけ見える）
drop policy if exists "ta_scores: read own" on public.ta_scores;
create policy "ta_scores: read own" on public.ta_scores
  for select using (auth.uid() = user_id);

-- 結果を送る（その日のいちばん良い結果だけを残す。良い＝解除数が多い、同じなら速い）
create or replace function public.submit_ta_score(
  p_book text, p_size integer, p_level text, p_cleared integer, p_time_ms integer, p_misses integer
)
returns public.ta_scores
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  today date := (now() at time zone 'Asia/Tokyo')::date;
  r public.ta_scores;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  -- ありえない記録は受け付けない（1 語に 1 秒もかからないことはない）
  if p_cleared < 0 or p_cleared > p_size or p_time_ms < p_cleared * 1000 or p_misses < 0 then
    raise exception 'invalid score';
  end if;

  insert into public.ta_scores as s (user_id, day, book, size, level, cleared, time_ms, misses, plays, updated_at)
  values (uid, today, p_book, p_size, p_level, p_cleared, p_time_ms, p_misses, 1, now())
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

-- リーダーボード（上位 p_limit 人＋自分）。p_day を省くと今日（日本時間）
create or replace function public.ta_leaderboard(
  p_book text, p_size integer, p_level text, p_day date default null, p_limit integer default 50
)
returns table (rank integer, username text, cleared integer, time_ms integer, misses integer, plays integer, is_me boolean)
language sql
stable
security definer
set search_path = public
as $$
  with b as (
    select
      (rank() over (order by s.cleared desc, s.time_ms asc))::int as rank,
      p.username,
      s.cleared::int, s.time_ms, s.misses::int, s.plays::int,
      s.user_id = auth.uid() as is_me
    from public.ta_scores s
    join public.profiles p on p.id = s.user_id
    where s.day = coalesce(p_day, (now() at time zone 'Asia/Tokyo')::date)
      and s.book = p_book and s.size = p_size and s.level = p_level
  )
  select * from b
  where b.rank <= least(greatest(p_limit, 1), 100) or b.is_me
  order by b.rank, b.time_ms, b.username;
$$;

revoke all on function public.submit_ta_score(text, integer, text, integer, integer, integer) from public;
grant execute on function public.submit_ta_score(text, integer, text, integer, integer, integer) to authenticated;
revoke all on function public.ta_leaderboard(text, integer, text, date, integer) from public;
grant execute on function public.ta_leaderboard(text, integer, text, date, integer) to authenticated;
grant select on public.ta_scores to authenticated;

notify pgrst, 'reload schema';
