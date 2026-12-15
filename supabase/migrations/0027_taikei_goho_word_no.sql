-- 体系漢文 句法編（40001〜40999）・語法編（50001〜50999）の学習記録を保存できるようにする。
-- word_no は smallint（上限 32767）だったため 40000 番台以降が入らなかった → integer に広げる。
alter table public.word_progress drop constraint if exists word_progress_word_no_check;
alter table public.study_logs drop constraint if exists study_logs_word_no_check;
alter table public.word_progress alter column word_no type integer;
alter table public.study_logs alter column word_no type integer;
alter table public.word_progress add constraint word_progress_word_no_check
  check (word_no between 1 and 400 or word_no between 10010 and 13159 or word_no between 20001 and 20999 or word_no between 30001 and 30999 or word_no between 40001 and 40999 or word_no between 50001 and 50999);
alter table public.study_logs add constraint study_logs_word_no_check
  check (word_no between 1 and 400 or word_no between 10010 and 13159 or word_no between 20001 and 20999 or word_no between 30001 and 30999 or word_no between 40001 and 40999 or word_no between 50001 and 50999);
