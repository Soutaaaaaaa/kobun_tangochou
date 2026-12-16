-- 古典学習帳：0030 の kg_sync を kg_saves に名前を変える。
-- 広告・追跡ブロッカーを内蔵したブラウザ（Decentr など）が、URL に「sync」を含む通信
-- （/rest/v1/kg_sync）を止めてしまい、その端末だけ中断中の学習・自己ベストが読み書きできなかったため。
-- 中身・決まり（自分の行だけ・名前と大きさの制限）はそのまま。何度実行しても同じ結果になる。
do $$
begin
  if to_regclass('public.kg_saves') is null and to_regclass('public.kg_sync') is not null then
    alter table public.kg_sync rename to kg_saves;
  elsif to_regclass('public.kg_saves') is not null and to_regclass('public.kg_sync') is not null then
    -- 0030 をもう一度流して空の kg_sync ができたときだけ片づける（中身があれば残す）
    if not exists (select 1 from public.kg_sync) then drop table public.kg_sync; end if;
  end if;
end $$;

create table if not exists public.kg_saves (
  user_id uuid not null references auth.users (id) on delete cascade,
  key text not null check (char_length(key) <= 200 and (key like 'session:%' or key like 'ta-best:%')),
  value jsonb not null check (pg_column_size(value) <= 65536),
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.kg_saves enable row level security;
drop policy if exists "kg_sync: own" on public.kg_saves;
drop policy if exists "kg_saves: own" on public.kg_saves;
create policy "kg_saves: own" on public.kg_saves for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.kg_saves to authenticated;
grant all on public.kg_saves to service_role;
