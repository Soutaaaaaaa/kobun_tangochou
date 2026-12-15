-- 古典学習帳：端末に置いている「中断中の学習」と「タイムアタックの自己ベスト」を、アカウントにも保存してどの端末でも使えるようにする。
-- key は端末での名前から「kobun-」を取ったもの（session:… / ta-best:…）。value はアプリが決めた形の JSON。
-- 終わった・やめた中断中の学習は、消した印（{"deleted":true,"at":…}）を残して、ほかの端末からも消えるようにする。
create table if not exists public.kg_sync (
  user_id uuid not null references auth.users (id) on delete cascade,
  key text not null check (char_length(key) <= 200 and (key like 'session:%' or key like 'ta-best:%')),
  value jsonb not null check (pg_column_size(value) <= 65536),
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.kg_sync enable row level security;
drop policy if exists "kg_sync: own" on public.kg_sync;
create policy "kg_sync: own" on public.kg_sync for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.kg_sync to authenticated;
grant all on public.kg_sync to service_role;
