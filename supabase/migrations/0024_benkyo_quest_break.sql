-- 勉強クエスト：休憩のすすめ
-- break_every：タイマーでこの分数続けて勉強したら休憩をすすめる（null＝すすめない）
-- break_minutes：すすめる休憩の長さ（分）。一時停止30分で自動記録になるので25分まで
-- 足すだけ・何度実行しても同じ

alter table public.bq_settings add column if not exists break_every int default 50;
alter table public.bq_settings add column if not exists break_minutes int not null default 10;
do $$ begin
  alter table public.bq_settings add constraint bq_settings_break_check
    check ((break_every is null or break_every between 15 and 180) and break_minutes between 1 and 25);
exception when duplicate_object then null; end $$;

notify pgrst, 'reload schema';
