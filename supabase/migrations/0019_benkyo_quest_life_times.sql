-- 勉強クエスト：生活の時間（昼飯・夜飯・睡眠）。ここには自動でも自分でも予定を置かない。足すだけ・何度実行しても同じ。
-- [{ weekday 0..6, kind lunch|dinner|sleep, start, end }]。end <= start なら日をまたぐ（weekday の夜〜翌朝）
alter table public.bq_settings add column if not exists life_times jsonb not null default '[]'::jsonb;
do $$ begin
  alter table public.bq_settings add constraint bq_settings_life_times_check check (jsonb_typeof(life_times) = 'array' and jsonb_array_length(life_times) <= 50);
exception when duplicate_object then null; end $$;
