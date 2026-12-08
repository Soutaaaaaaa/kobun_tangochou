-- 勉強クエスト：タイマーの一時停止（端末をまたいで続ける）
-- paused_at：止めた時刻（動いているときは null）／ paused_ms：これまでに止めていた合計（ミリ秒）
-- 足すだけ・何度実行しても同じ

alter table public.bq_active_timer add column if not exists paused_at timestamptz;
alter table public.bq_active_timer add column if not exists paused_ms bigint not null default 0;
do $$ begin
  alter table public.bq_active_timer add constraint bq_active_timer_paused_ms_check check (paused_ms >= 0);
exception when duplicate_object then null; end $$;

notify pgrst, 'reload schema';
