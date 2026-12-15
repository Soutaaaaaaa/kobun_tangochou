-- 0024：休憩のすすめ
begin;
insert into auth.users (id, raw_user_meta_data) values ('aaaaaaaa-0000-0000-0000-000000000024', '{"username":"bq_br"}');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000024', true);
do $$
begin
  insert into public.bq_settings (user_id) values ('aaaaaaaa-0000-0000-0000-000000000024');
  if (select row(break_every, break_minutes)::text from public.bq_settings) <> row(50, 10)::text then raise exception '初期値'; end if;
  update public.bq_settings set break_every = null, break_minutes = 5;
  begin update public.bq_settings set break_every = 10; raise exception '短すぎる間隔'; exception when check_violation then null; end;
  begin update public.bq_settings set break_minutes = 30; raise exception '長すぎる休憩'; exception when check_violation then null; end;
end $$;
select '0024 break: OK';
rollback;
