-- 勉強クエスト（別アプリ）用のテーブル。古典学習帳と同じプロジェクトに bq_ 付きで置く
-- 何度実行しても同じ結果になるように書く

-- ---------- 設定 ----------
create table if not exists public.bq_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  weekly_target_override int check (weekly_target_override is null or weekly_target_override >= 0),
  notify_start boolean not null default true,
  notify_followup boolean not null default true,
  word_deadline int not null default 1260 check (word_deadline between 0 and 1440),
  onboarded boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- 科目 ----------
create table if not exists public.bq_subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 30),
  weakness smallint not null check (weakness between 1 and 5),
  color text not null default '#ff6b57',
  active boolean not null default true,
  sort int not null default 0,
  kind text not null default 'time' check (kind in ('time', 'words')),
  weekly_word_target int check (weekly_word_target is null or weekly_word_target >= 0)
);
create index if not exists bq_subjects_user on public.bq_subjects (user_id);
create unique index if not exists bq_subjects_one_words on public.bq_subjects (user_id) where kind = 'words';

-- ---------- 試験 ----------
create table if not exists public.bq_exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 40),
  start_date date not null,
  days smallint not null default 1 check (days between 1 and 14),
  priority text not null default 'main' check (priority in ('main', 'sub')),
  subject_ids uuid[] not null default '{}'
);
create index if not exists bq_exams_user on public.bq_exams (user_id);

-- ---------- 勉強できる時間帯（曜日ごと） ----------
create table if not exists public.bq_availability (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  start_min smallint not null check (start_min between 0 and 1440),
  end_min smallint not null check (end_min between 0 and 1440),
  check (start_min < end_min)
);
create index if not exists bq_availability_user on public.bq_availability (user_id);

-- ---------- 勉強できない日・時間 ----------
create table if not exists public.bq_days_off (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  start_min smallint check (start_min between 0 and 1440),
  end_min smallint check (end_min between 0 and 1440),
  note text not null default '',
  check ((start_min is null) = (end_min is null)),
  check (start_min is null or start_min < end_min)
);
create index if not exists bq_days_off_user on public.bq_days_off (user_id, date);

-- ---------- 週（目標は週の初めに固定） ----------
create table if not exists public.bq_weeks (
  user_id uuid not null references auth.users (id) on delete cascade,
  week_start date not null,
  target_minutes int not null default 0,
  allocation jsonb not null default '{}'::jsonb,
  overflow_minutes int not null default 0,
  word_target int not null default 0,
  version int not null default 0,          -- 保存のたびに1増える（2台同時に保存したときの見分け用）
  primary key (user_id, week_start)
);

-- ---------- 予定（クエスト） ----------
create table if not exists public.bq_blocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  start_min smallint not null check (start_min between 0 and 1440),
  end_min smallint not null check (end_min between 0 and 1440),
  subject_id uuid not null references public.bq_subjects (id) on delete cascade,
  kind text not null default 'normal' check (kind in ('normal', 'revenge')),
  status text not null default 'planned' check (status in ('planned', 'cleared', 'partial', 'missed')),
  week_start date not null,
  check (start_min < end_min)
);
create index if not exists bq_blocks_user_week on public.bq_blocks (user_id, week_start);
create index if not exists bq_blocks_date on public.bq_blocks (date, start_min);

-- ---------- 古文単語の問題数クエスト ----------
create table if not exists public.bq_word_quests (
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  target int not null check (target >= 0),
  deadline smallint not null default 1260,
  primary key (user_id, date)
);

-- ---------- 勉強の記録 ----------
create table if not exists public.bq_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid not null references public.bq_subjects (id) on delete cascade,
  started_at timestamptz not null,
  minutes smallint not null check (minutes between 1 and 180),
  block_id uuid references public.bq_blocks (id) on delete set null,
  source text not null default 'timer' check (source in ('timer', 'manual')),
  xp int not null default 0
);
create index if not exists bq_sessions_user_time on public.bq_sessions (user_id, started_at);

-- ---------- 動いているタイマー（端末をまたいで続ける） ----------
create table if not exists public.bq_active_timer (
  user_id uuid primary key references auth.users (id) on delete cascade,
  subject_id uuid not null references public.bq_subjects (id) on delete cascade,
  block_id uuid references public.bq_blocks (id) on delete set null,
  started_at timestamptz not null
);

-- ---------- プッシュ通知の登録 ----------
create table if not exists public.bq_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists bq_push_user on public.bq_push_subscriptions (user_id);

-- ---------- 送った通知の記録（service_role だけが使う） ----------
create table if not exists public.bq_notification_log (
  ref text not null,
  kind text not null,
  sent_at timestamptz not null default now(),
  primary key (ref, kind)
);
alter table public.bq_notification_log enable row level security;
revoke all on public.bq_notification_log from anon, authenticated;

-- 予定の日付・開始時刻が変わったら、もう一度通知できるようにする
create or replace function public.bq_blocks_reset_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.date is distinct from old.date or new.start_min is distinct from old.start_min then
    delete from public.bq_notification_log where ref = old.id::text;
  end if;
  return new;
end;
$$;
drop trigger if exists bq_blocks_reset_notify on public.bq_blocks;
create trigger bq_blocks_reset_notify
  after update on public.bq_blocks
  for each row execute function public.bq_blocks_reset_notify();

-- ---------- 週の計画をまとめて保存 ----------
-- 週・予定・単語クエストを1つのトランザクションで書く。途中で通信が切れても半端に残らない。
-- p_base_version は読み込んだときの版（週がなかったら null）。その後にほかの端末が保存していたら
-- 'bq_plan_conflict' で断る（アプリは読み直して作り直す）。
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
  -- 同じ人・同じ週の保存は1つずつ
  perform pg_advisory_xact_lock(hashtextextended(uid::text || ':' || ws::text, 0));
  select version into cur from public.bq_weeks where user_id = uid and week_start = ws;
  if cur is distinct from p_base_version then
    raise exception 'bq_plan_conflict: base % but now %', p_base_version, cur;
  end if;

  insert into public.bq_weeks (user_id, week_start, target_minutes, allocation, overflow_minutes, word_target, version)
  values (uid, ws, (p_week->>'target_minutes')::int, coalesce(p_week->'allocation', '{}'::jsonb),
          (p_week->>'overflow_minutes')::int, (p_week->>'word_target')::int, coalesce(cur, 0) + 1)
  on conflict (user_id, week_start) do update set
    target_minutes = excluded.target_minutes, allocation = excluded.allocation,
    overflow_minutes = excluded.overflow_minutes, word_target = excluded.word_target, version = excluded.version;

  delete from public.bq_blocks where user_id = uid and id = any(coalesce(p_delete, '{}'));
  insert into public.bq_blocks (id, user_id, date, start_min, end_min, subject_id, kind, status, week_start)
  select (b->>'id')::uuid, uid, (b->>'date')::date, (b->>'start_min')::int, (b->>'end_min')::int,
         (b->>'subject_id')::uuid, b->>'kind', b->>'status', ws
  from jsonb_array_elements(coalesce(p_blocks, '[]'::jsonb)) b
  on conflict (id) do update set
    date = excluded.date, start_min = excluded.start_min, end_min = excluded.end_min, subject_id = excluded.subject_id,
    kind = excluded.kind, status = excluded.status, week_start = excluded.week_start;

  delete from public.bq_word_quests where user_id = uid and date between ws and ws + 6;
  insert into public.bq_word_quests (user_id, date, target, deadline)
  select uid, (q->>'date')::date, (q->>'target')::int, (q->>'deadline')::int
  from jsonb_array_elements(coalesce(p_quests, '[]'::jsonb)) q;

  return coalesce(cur, 0) + 1;
end;
$$;
revoke all on function public.bq_save_plan(jsonb, int, jsonb, uuid[], jsonb) from public, anon;
grant execute on function public.bq_save_plan(jsonb, int, jsonb, uuid[], jsonb) to authenticated;

-- ---------- 古典学習帳の解答数（日本時間の日ごと） ----------
create or replace view public.bq_word_counts with (security_invoker = true) as
  select user_id, (created_at at time zone 'Asia/Tokyo')::date as day, count(*)::int as answers
  from public.study_logs
  group by 1, 2;
grant select on public.bq_word_counts to authenticated;
-- 通知の仕組み（Edge Function は service_role で動く）が全員分を数えられるように。
-- security_invoker なので、元の study_logs も読めないといけない（読み取りの権限を足すだけ）
grant select on public.bq_word_counts to service_role;
grant select on public.study_logs to service_role;

-- ---------- RLS：自分の行だけ ----------
do $$
declare t text;
begin
  foreach t in array array['bq_settings', 'bq_subjects', 'bq_exams', 'bq_availability', 'bq_days_off', 'bq_weeks',
                           'bq_blocks', 'bq_word_quests', 'bq_sessions', 'bq_active_timer', 'bq_push_subscriptions']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "%s: own" on public.%I', t, t);
    execute format('create policy "%s: own" on public.%I for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)', t, t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
grant all on public.bq_notification_log to service_role;
