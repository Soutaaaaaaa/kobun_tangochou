-- 古典学習帳：表示・学習の設定（見た目、文字の大きさなど）をアカウントに保存し、どの端末でも同じにする。
-- 中身はアプリ側で形を確かめて使うので、ここでは「オブジェクトであること」と大きさだけ制限する。
alter table public.kg_prefs add column if not exists settings jsonb;

alter table public.kg_prefs drop constraint if exists kg_prefs_settings_shape;
alter table public.kg_prefs add constraint kg_prefs_settings_shape
  check (settings is null or (jsonb_typeof(settings) = 'object' and pg_column_size(settings) <= 4096));
