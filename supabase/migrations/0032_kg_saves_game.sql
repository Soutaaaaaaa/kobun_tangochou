-- 古典学習帳：kg_saves に、百鬼夜行モードの記録（game:…。武器・霊玉・倒した妖怪）も入れられるようにする。
-- 名前の決まり（key の check）を広げるだけで、今ある行・学習記録・ほかの決まりは変えない。何度実行しても同じ結果になる。
alter table public.kg_saves drop constraint if exists kg_sync_key_check;
alter table public.kg_saves drop constraint if exists kg_saves_key_check;
alter table public.kg_saves add constraint kg_saves_key_check
  check (char_length(key) <= 200 and (key like 'session:%' or key like 'ta-best:%' or key like 'game:%'));
