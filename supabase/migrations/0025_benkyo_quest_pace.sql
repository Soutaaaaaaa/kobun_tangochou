-- 勉強クエスト：予定の組み方
-- pace_target：おまかせの週の目標を、直近2週の実績に合わせる（false＝いつも使える時間の8割）
-- max_block：自動で組む予定の、1回の長さの上限（分）
-- 足すだけ・何度実行しても同じ

alter table public.bq_settings add column if not exists pace_target boolean not null default true;
alter table public.bq_settings add column if not exists max_block int not null default 90;
do $$ begin
  alter table public.bq_settings add constraint bq_settings_max_block_check
    check (max_block between 30 and 180 and max_block % 15 = 0);
exception when duplicate_object then null; end $$;

notify pgrst, 'reload schema';
