-- 0020：ほかの人の週の表を見る（申請→許可→見るだけ）
begin;
insert into auth.users (id, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000020', '{"username":"owner20"}'),
  ('bbbbbbbb-0000-0000-0000-000000000020', '{"username":"viewer20"}'),
  ('cccccccc-0000-0000-0000-000000000020', '{"username":"other20"}');
set local role authenticated;

-- owner の予定（科目・教材・予定2つ）
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000020', true);
do $$
declare v int;
begin
  insert into public.bq_subjects (id, user_id, name, weakness, kind, color)
  values ('11111111-0000-0000-0000-000000000020', 'aaaaaaaa-0000-0000-0000-000000000020', '数学', 3, 'time', '#ff6b57');
  insert into public.bq_materials (id, user_id, subject_id, name, total, unit, items)
  values ('44444444-0000-0000-0000-000000000020', 'aaaaaaaa-0000-0000-0000-000000000020', '11111111-0000-0000-0000-000000000020', '共通テスト過去問', 2, '回',
          '[{"no":1,"label":"2024本試","done":false},{"no":2,"label":"2024追試","done":false}]');
  v := public.bq_save_plan('{"week_start":"2026-12-14","target_minutes":120,"allocation":{},"overflow_minutes":0,"word_target":0}', null,
    '[{"id":"33333333-0000-0000-0000-000000000201","date":"2026-12-15","start_min":1035,"end_min":1080,"subject_id":"11111111-0000-0000-0000-000000000020","kind":"normal","status":"planned","pinned":true,"note":"時間を計る","material_id":"44444444-0000-0000-0000-000000000020","range_from":2,"range_to":2},
      {"id":"33333333-0000-0000-0000-000000000202","date":"2026-12-14","start_min":1020,"end_min":1035,"subject_id":"11111111-0000-0000-0000-000000000020","kind":"revenge","status":"cleared"}]',
    '{}', '[]');
end $$;

-- 申請する前は見えない。テーブルも直接は読めない・書けない
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000020', true);
do $$
begin
  if public.bq_shared_week('aaaaaaaa-0000-0000-0000-000000000020', '2026-12-14') is not null then raise exception '申請前に見えた'; end if;
  if exists (select 1 from public.bq_blocks where user_id = 'aaaaaaaa-0000-0000-0000-000000000020') then raise exception '予定のテーブルが読めた'; end if;
  begin
    insert into public.bq_shares (owner_id, viewer_id, status) values ('aaaaaaaa-0000-0000-0000-000000000020', 'bbbbbbbb-0000-0000-0000-000000000020', 'accepted');
    raise exception '直接許可を書けた';
  exception when insufficient_privilege then null;
  end;
  -- いないアカウント名・自分
  begin perform public.bq_share_request('nobody20'); raise exception 'いない人に申請できた'; exception when no_data_found then null; end;
  begin perform public.bq_share_request('viewer20'); raise exception '自分に申請できた'; exception when invalid_parameter_value then null; end;
  -- 申請（大文字・空白があってもよい）。2回目は何も起きない
  perform public.bq_share_request(' Owner20 ');
  perform public.bq_share_request('owner20');
  if (select count(*) from public.bq_share_list()) <> 1 then raise exception '申請が1件でない'; end if;
  if (select row(direction, username, status)::text from public.bq_share_list()) <> row('see', 'owner20', 'pending')::text then raise exception '申請した側の一覧'; end if;
  -- 許可される前は見えない。自分では許可できない
  if public.bq_shared_week('aaaaaaaa-0000-0000-0000-000000000020', '2026-12-14') is not null then raise exception '許可前に見えた'; end if;
  begin perform public.bq_share_accept((select id from public.bq_shares)); raise exception '申請した側が許可できた'; exception when no_data_found then null; end;
end $$;

-- 関係ない人には申請が見えず、許可も取り消しもできない
select set_config('request.jwt.claim.sub', 'cccccccc-0000-0000-0000-000000000020', true);
do $$
declare sid uuid;
begin
  if exists (select 1 from public.bq_shares) or exists (select 1 from public.bq_share_list()) then raise exception 'ほかの人の申請が見えた'; end if;
  reset role;
  select id into sid from public.bq_shares;
  set local role authenticated;
  begin perform public.bq_share_accept(sid); raise exception '関係ない人が許可できた'; exception when no_data_found then null; end;
  perform public.bq_share_remove(sid);
  reset role;
  if not exists (select 1 from public.bq_shares) then raise exception '関係ない人が消せた'; end if;
  set local role authenticated;
end $$;

-- 申請された人は一覧で見て、許可する
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000020', true);
do $$
declare sid uuid;
begin
  select id into sid from public.bq_share_list() where direction = 'show' and username = 'viewer20' and status = 'pending';
  if sid is null then raise exception '申請された側の一覧'; end if;
  perform public.bq_share_accept(sid);
  if (select status from public.bq_share_list()) <> 'accepted' then raise exception '許可されない'; end if;
  -- 許可しても、見せる人は相手の予定を見られない（一方通行）
  if public.bq_shared_week('bbbbbbbb-0000-0000-0000-000000000020', '2026-12-14') is not null then raise exception '逆向きに見えた'; end if;
end $$;

-- 許可されたら、週の予定が見える（見るだけ：テーブルは今も読めない・書けない）
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000020', true);
do $$
declare w jsonb; b jsonb;
begin
  w := public.bq_shared_week('aaaaaaaa-0000-0000-0000-000000000020', '2026-12-14');
  if w is null then raise exception '許可後に見えない'; end if;
  if w ->> 'username' <> 'owner20' or (w ->> 'targetMinutes')::int <> 120 then raise exception '週の情報 %', w; end if;
  if jsonb_array_length(w -> 'blocks') <> 2 then raise exception '予定の数 %', w; end if;
  b := w -> 'blocks' -> 0;
  if b ->> 'date' <> '2026-12-14' or (b ->> 'start')::int <> 1020 or (b ->> 'end')::int <> 1035 or b ->> 'status' <> 'cleared' or b ->> 'kind' <> 'revenge' then raise exception '1つ目 %', b; end if;
  b := w -> 'blocks' -> 1;
  if b ->> 'subjectName' <> '数学' or b ->> 'color' <> '#ff6b57' or b ->> 'note' <> '時間を計る' or b ->> 'materialName' <> '共通テスト過去問' or b ->> 'itemLabel' <> '2024追試' or (b ->> 'pinned')::boolean is not true then raise exception '2つ目 %', b; end if;
  -- ほかの週は空
  if jsonb_array_length(public.bq_shared_week('aaaaaaaa-0000-0000-0000-000000000020', '2026-12-07') -> 'blocks') <> 0 then raise exception 'ほかの週'; end if;
  if exists (select 1 from public.bq_blocks where user_id = 'aaaaaaaa-0000-0000-0000-000000000020') then raise exception '予定のテーブルが読めた'; end if;
  update public.bq_blocks set note = 'x' where user_id = 'aaaaaaaa-0000-0000-0000-000000000020';
end $$;

-- 見せる人が許可をやめると、もう見えない
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000020', true);
do $$
begin
  if (select note from public.bq_blocks where id = '33333333-0000-0000-0000-000000000201') <> '時間を計る' then raise exception '見る人が書き換えた'; end if;
  perform public.bq_share_remove((select id from public.bq_share_list()));
end $$;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000020', true);
do $$
begin
  if public.bq_shared_week('aaaaaaaa-0000-0000-0000-000000000020', '2026-12-14') is not null then raise exception '取り消したのに見えた'; end if;
  if exists (select 1 from public.bq_share_list()) then raise exception '取り消したのに一覧に残った'; end if;
end $$;

-- ログインしていない人は使えない
reset role;
set local role anon;
do $$
begin
  begin perform public.bq_share_list(); raise exception 'anon が呼べた'; exception when insufficient_privilege then null; end;
end $$;
reset role;

select '0020 benkyo quest shares: OK';
rollback;
