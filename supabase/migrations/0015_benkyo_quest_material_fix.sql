-- 勉強クエスト：教材の直し。足す・付け替えるだけ・何度実行しても同じ。
-- 1) 「今ここまで」を入れた時刻。それより前に終わった予定のクリアは到達点に数えない（入れ直して直せるように）
alter table public.bq_materials add column if not exists position_set_at timestamptz;

-- 2) 予定には自分の教材しかつなげない（教材の id と持ち主の組で参照する）
create unique index if not exists bq_materials_id_user on public.bq_materials (id, user_id);
alter table public.bq_blocks drop constraint if exists bq_blocks_material_id_fkey;
do $$ begin
  alter table public.bq_blocks add constraint bq_blocks_material_owner_fkey
    foreign key (material_id, user_id) references public.bq_materials (id, user_id) on delete set null (material_id);
exception when duplicate_object then null; end $$;

-- 3) 教材ごとの到達点（クリアした予定の範囲の終わりの最大。入れ直した時刻より後に終わった予定だけ）
create or replace function public.bq_material_reached()
returns table (material_id uuid, range_to int)
language sql stable security invoker set search_path = public
as $$
  select b.material_id, max(b.range_to)
  from public.bq_blocks b
  join public.bq_materials m on m.id = b.material_id and m.user_id = b.user_id
  where b.user_id = auth.uid() and b.status = 'cleared' and b.range_to is not null
    and (m.position_set_at is null or ((b.date + make_interval(mins => b.end_min)) at time zone 'Asia/Tokyo') > m.position_set_at)
  group by b.material_id
$$;
revoke all on function public.bq_material_reached() from public, anon;
grant execute on function public.bq_material_reached() to authenticated;
