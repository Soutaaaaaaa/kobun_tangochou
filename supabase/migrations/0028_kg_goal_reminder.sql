-- 古典学習帳：1日の目標問題数と、毎日決まった時刻の通知。
-- 通知の登録は勉強クエスト（bq_push_subscriptions）とは別のテーブルにする
-- （ブラウザの通知の登録はアプリ＝サイトごとなので、混ぜると相手のアプリの通知として届いてしまう）。
-- 通知は bq-send-reminders（pg_cron が毎分呼ぶ）がいっしょに送る。

-- ---------- 目標と通知の設定（1人1行） ----------
create table if not exists public.kg_prefs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- 1日の目標問題数。0 は目標なし
  daily_goal int not null default 0 check (daily_goal between 0 and 1000),
  -- 毎日の通知
  remind_enabled boolean not null default false,
  -- 通知する時刻（日本時間、0時からの分）
  remind_min int not null default 1260 check (remind_min between 0 and 1439),
  -- 目標（目標なしなら1問）に届いていない日だけ通知する
  remind_only_if_needed boolean not null default true,
  updated_at timestamptz not null default now()
);

-- ---------- プッシュ通知の登録（古典学習帳の分） ----------
create table if not exists public.kg_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists kg_push_user on public.kg_push_subscriptions (user_id);

do $$
declare t text;
begin
  foreach t in array array['kg_prefs', 'kg_push_subscriptions']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "%s: own" on public.%I', t, t);
    execute format('create policy "%s: own" on public.%I for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)', t, t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- 同じ端末でログインし直したときは、通知の登録を今の人へ付けかえる（0026 と同じ考え方）
create or replace function public.kg_save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not authenticated'; end if;
  if coalesce(p_endpoint, '') = '' or coalesce(p_p256dh, '') = '' or coalesce(p_auth, '') = '' then
    raise exception 'invalid subscription' using errcode = '22023';
  end if;
  insert into public.kg_push_subscriptions (user_id, endpoint, p256dh, auth)
  values (uid, p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;

revoke all on function public.kg_save_push_subscription(text, text, text) from public, anon;
grant execute on function public.kg_save_push_subscription(text, text, text) to authenticated;
