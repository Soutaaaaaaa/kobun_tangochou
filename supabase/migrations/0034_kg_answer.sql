-- 古典学習帳：答えの送り直し。通信が切れて送れなかった答えを、あとで送り直しても二重に数えないようにする。
-- ・study_logs に「答えの番号」（アプリが答えごとに作る）の欄を足す。今までの行は空のまま（空どうしは重ならない扱い）
-- ・その番号を受け取る kg_answer を足す。同じ番号が2度届いたら、2度目は何もしない
-- 今までの record_answer と、勉強クエスト（bq_…）の表・関数は変えない。何度実行しても同じ結果になる。
alter table public.study_logs add column if not exists answer_id uuid;
create unique index if not exists study_logs_answer_id on public.study_logs (user_id, answer_id);

-- p_ago_ms＝答えてから送るまでにかかった時間（ミリ秒）。端末の時計がずれていてもよいように、時刻ではなく経過時間で受け取る
create or replace function public.kg_answer(p_id uuid, p_word_no integer, p_correct boolean, p_mode text, p_ago_ms bigint default 0)
returns public.word_progress
language plpgsql
security invoker   -- RLS がそのまま効く（本人の記録だけ）
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  -- 答えた時刻（長くても90日前まで）
  at timestamptz := now() - least(greatest(coalesce(p_ago_ms, 0), 0), 7776000000) * interval '1 millisecond';
  r public.word_progress;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  if p_id is null then
    raise exception 'answer id is required';
  end if;

  insert into public.study_logs (user_id, word_no, correct, mode, created_at, answer_id)
  values (uid, p_word_no, p_correct, p_mode, at, p_id)
  on conflict (user_id, answer_id) do nothing;

  if not found then
    -- もう数えた答え。今の状態だけを返す
    select * into r from public.word_progress where user_id = uid and word_no = p_word_no;
    return r;
  end if;

  -- 規則は record_answer と同じ。ただし、もっと新しい記録（ほかの端末の答えなど）があるときは、回数だけを足して今の状態は変えない
  -- （通信の揺れで少し前後するぶん、1分までは同じ順とみなす）
  insert into public.word_progress as wp (
    user_id, word_no, is_weak, last_result, correct_count, wrong_count, streak,
    first_studied_at, last_studied_at, last_correct_at, last_wrong_at, updated_at
  ) values (
    uid, p_word_no, not p_correct, p_correct,
    case when p_correct then 1 else 0 end,
    case when p_correct then 0 else 1 end,
    case when p_correct then 1 else 0 end,
    at, at,
    case when p_correct then at end,
    case when p_correct then null else at end,
    now()
  )
  on conflict (user_id, word_no) do update set
    is_weak = case
      when wp.last_studied_at > at + interval '1 minute' then wp.is_weak
      when not p_correct then true
      when wp.streak + 1 >= 2 then false
      else wp.is_weak
    end,
    last_result = case when wp.last_studied_at > at + interval '1 minute' then wp.last_result else p_correct end,
    correct_count = wp.correct_count + case when p_correct then 1 else 0 end,
    wrong_count = wp.wrong_count + case when p_correct then 0 else 1 end,
    streak = case
      when wp.last_studied_at > at + interval '1 minute' then wp.streak
      when p_correct then wp.streak + 1
      else 0
    end,
    -- greatest・least は、片方が空ならもう片方になる
    first_studied_at = least(wp.first_studied_at, at),
    last_studied_at = greatest(wp.last_studied_at, at),
    last_correct_at = case when p_correct then greatest(wp.last_correct_at, at) else wp.last_correct_at end,
    last_wrong_at = case when p_correct then wp.last_wrong_at else greatest(wp.last_wrong_at, at) end,
    updated_at = now()
  returning * into r;

  return r;
end;
$$;

revoke all on function public.kg_answer(uuid, integer, boolean, text, bigint) from public, anon;
grant execute on function public.kg_answer(uuid, integer, boolean, text, bigint) to authenticated;

notify pgrst, 'reload schema';
