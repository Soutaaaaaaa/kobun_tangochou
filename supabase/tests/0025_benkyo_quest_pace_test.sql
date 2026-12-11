-- 0025：予定の組み方
begin;
insert into auth.users (id, raw_user_meta_data) values ('aaaaaaaa-0000-0000-0000-000000000025', '{"username":"bq_pace"}');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000025', true);
do $$
begin
  insert into public.bq_settings (user_id) values ('aaaaaaaa-0000-0000-0000-000000000025');
  if (select row(pace_target, max_block)::text from public.bq_settings) <> row(true, 90)::text then raise exception '初期値'; end if;
  update public.bq_settings set pace_target = false, max_block = 45;
  begin update public.bq_settings set max_block = 20; raise exception '短すぎる'; exception when check_violation then null; end;
  begin update public.bq_settings set max_block = 50; raise exception '15分きざみでない'; exception when check_violation then null; end;
  begin update public.bq_settings set max_block = 240; raise exception '長すぎる'; exception when check_violation then null; end;
end $$;
select '0025 pace: OK';
rollback;
