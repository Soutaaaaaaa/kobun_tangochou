-- 古典学習帳：自分で単語・漢字を足せるようにする。
-- ・kg_saves に mine:…（自分で足した語）も入れられるようにする
-- ・学習記録の番号に、自分で足した語の番号（100000000〜1999999999）も使えるようにする
-- 決まり（check）を広げるだけで、今ある行・学習記録・ほかの決まりは変えない。何度実行しても同じ結果になる。
alter table public.kg_saves drop constraint if exists kg_saves_key_check;
alter table public.kg_saves add constraint kg_saves_key_check
  check (char_length(key) <= 200 and (key like 'session:%' or key like 'ta-best:%' or key like 'game:%' or key like 'drill:%' or key like 'mine:%'));

alter table public.word_progress drop constraint if exists word_progress_word_no_check;
alter table public.word_progress add constraint word_progress_word_no_check
  check (word_no between 1 and 400 or word_no between 10010 and 13159 or word_no between 20001 and 20999 or word_no between 30001 and 30999 or word_no between 40001 and 40999 or word_no between 50001 and 50999 or word_no between 100000000 and 1999999999);
alter table public.study_logs drop constraint if exists study_logs_word_no_check;
alter table public.study_logs add constraint study_logs_word_no_check
  check (word_no between 1 and 400 or word_no between 10010 and 13159 or word_no between 20001 and 20999 or word_no between 30001 and 30999 or word_no between 40001 and 40999 or word_no between 50001 and 50999 or word_no between 100000000 and 1999999999);
