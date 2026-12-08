-- 勉強クエスト：過去問の点数
-- 回ごとの点数は items の中（{ no, label, done, setAt, score, max, scoredAt }）に入れる。
-- 教材ごとに、満点（次の回に自動で入れる）と目標点（グラフの横線）を持つ。null は決めていない
-- 足すだけ・何度実行しても同じ

alter table public.bq_materials add column if not exists score_max int;
alter table public.bq_materials add column if not exists score_target int;
do $$ begin
  alter table public.bq_materials add constraint bq_materials_score_check
    check ((score_max is null or score_max between 1 and 10000) and (score_target is null or score_target between 0 and 10000));
exception when duplicate_object then null; end $$;

notify pgrst, 'reload schema';
