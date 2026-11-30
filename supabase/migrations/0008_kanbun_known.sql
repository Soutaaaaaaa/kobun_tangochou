-- 漢文ヤマのヤマを追加：学習記録の単語番号の範囲を広げる
--   古文単語400 … 1〜400
--   古文単語315 … 10010〜13159
--   315 おまけ  … 20001〜20999
--   漢文ヤマのヤマ … 30000 + 通し番号 → 30001〜30999
alter table public.word_progress drop constraint if exists word_progress_word_no_check;
alter table public.word_progress
  add constraint word_progress_word_no_check
  check (word_no between 1 and 400 or word_no between 10010 and 13159 or word_no between 20001 and 20999 or word_no between 30001 and 30999);

alter table public.study_logs drop constraint if exists study_logs_word_no_check;
alter table public.study_logs
  add constraint study_logs_word_no_check
  check (word_no between 1 and 400 or word_no between 10010 and 13159 or word_no between 20001 and 20999 or word_no between 30001 and 30999);

-- 単語を調べたときに「覚えた」にする／外す（解答数・カレンダーには数えない）
--   覚えた：直近の結果を正解にして、苦手リストから外す
--   外す　：直近の結果を消す（未回答と同じ扱い。正解・不正解の回数は残す）
create or replace function public.set_known(p_word_no integer, p_known boolean)
returns public.word_progress
language plpgsql
security invoker
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  r public.word_progress;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  insert into public.word_progress as wp (user_id, word_no, is_weak, last_result, first_studied_at, last_studied_at, updated_at)
  values (uid, p_word_no, false, case when p_known then true else null end,
          case when p_known then now() else null end, case when p_known then now() else null end, now())
  on conflict (user_id, word_no) do update set
    is_weak = case when p_known then false else wp.is_weak end,
    last_result = case when p_known then true else null end,
    first_studied_at = case when p_known then coalesce(wp.first_studied_at, now()) else wp.first_studied_at end,
    last_studied_at = case when p_known then now() else wp.last_studied_at end,
    updated_at = now()
  returning * into r;
  return r;
end;
$$;

grant execute on function public.set_known(integer, boolean) to authenticated;

notify pgrst, 'reload schema';
