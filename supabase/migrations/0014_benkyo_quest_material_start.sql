-- 勉強クエスト：教材を足したときの「今ここまで」（予定どおりの線の出発点）。足すだけ・何度実行しても同じ。
alter table public.bq_materials add column if not exists start_position int not null default 0;
do $$ begin
  alter table public.bq_materials add constraint bq_materials_start_position_check check (start_position >= 0);
exception when duplicate_object then null; end $$;
