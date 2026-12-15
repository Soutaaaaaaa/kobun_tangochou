-- 勉強クエスト：過去問の教材（年度・回の一覧にチェックを付けていく）。足すだけ・何度実行しても同じ。
-- items：回の一覧 [{ no, label, done, setAt }]。null はふつうの教材。予定は range_from = range_to = no で回を指す
alter table public.bq_materials add column if not exists items jsonb;
-- 次に振る回の番号（消した番号を使い回さないため）
alter table public.bq_materials add column if not exists items_next int;
do $$ begin
  alter table public.bq_materials add constraint bq_materials_items_check check (items is null or jsonb_typeof(items) = 'array');
exception when duplicate_object then null; end $$;

-- 過去問の、クリアした予定に書いた回と、その予定が終わる時刻（とびとびに解くので最大値ではなく全部返す）
create or replace function public.bq_past_cleared()
returns table (material_id uuid, range_to int, cleared_at timestamptz)
language sql stable security invoker set search_path = public
as $$
  select b.material_id, b.range_to, ((b.date + make_interval(mins => b.end_min)) at time zone 'Asia/Tokyo')
  from public.bq_blocks b
  join public.bq_materials m on m.id = b.material_id and m.user_id = b.user_id
  where b.user_id = auth.uid() and b.status = 'cleared' and b.range_to is not null and m.items is not null
$$;
revoke all on function public.bq_past_cleared() from public, anon;
grant execute on function public.bq_past_cleared() to authenticated;
