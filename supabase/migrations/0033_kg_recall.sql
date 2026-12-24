-- 古典学習帳：忘れかけ復習。解答の記録（study_logs）から、語ごとの「覚え具合の段」と「最後に段が決まった日」を計算する。
-- 新しい表は作らない（今までの記録からそのまま計算できる）。何度実行しても同じ結果になる。
--
-- 決まり（アプリの src/lib/recall.ts と同じにする）：
--   段 0＝まちがえた、1＝はじめて正解。次に出すのは、段ごとに gaps 日後
--   出す日になってからの正解で1段上がる。それより早い正解では変わらない。まちがえると0段
--   同じ日に1回でもまちがえたら、その日はまちがい（同じ日に何度答えても、結果は同じ）
create or replace function public.kg_recall(p_tz text default 'Asia/Tokyo')
returns jsonb
language plpgsql
stable
security invoker   -- RLS がそのまま効く（本人の記録だけ）
set search_path = public
as $$
declare
  gaps constant int[] := array[1, 1, 3, 7, 21, 60];
  r record;
  cur int := null;
  lv int;
  at date;
  nos int[] := '{}';
  vals jsonb[] := '{}';
begin
  for r in
    select l.word_no as n, (l.created_at at time zone p_tz)::date as d, bool_and(l.correct) as ok
    from public.study_logs l
    where l.user_id = auth.uid()
    group by 1, 2
    order by 1, 2
  loop
    if cur is distinct from r.n then
      if cur is not null then nos := nos || cur; vals := vals || jsonb_build_array(lv, at); end if;
      cur := r.n;
      lv := case when r.ok then 1 else 0 end;
      at := r.d;
    elsif not r.ok then
      lv := 0;
      at := r.d;
    elsif r.d - at >= gaps[lv + 1] then
      lv := least(lv + 1, 5);
      at := r.d;
    end if;
  end loop;
  if cur is not null then nos := nos || cur; vals := vals || jsonb_build_array(lv, at); end if;
  return coalesce((select jsonb_object_agg(x.n::text, x.v) from unnest(nos, vals) as x(n, v)), '{}'::jsonb);
end;
$$;

revoke all on function public.kg_recall(text) from public;
grant execute on function public.kg_recall(text) to authenticated;

-- 見分けドリル・助動詞ドリルの記録（drill:…）も kg_saves に入れられるようにする（名前の決まりを広げるだけ）
alter table public.kg_saves drop constraint if exists kg_saves_key_check;
alter table public.kg_saves add constraint kg_saves_key_check
  check (char_length(key) <= 200 and (key like 'session:%' or key like 'ta-best:%' or key like 'game:%' or key like 'drill:%'));

notify pgrst, 'reload schema';
