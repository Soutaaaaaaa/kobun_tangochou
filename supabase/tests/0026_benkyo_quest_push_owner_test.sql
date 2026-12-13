-- 0026：同じ端末の通知の登録を、ログインし直した人へ付けかえる
begin;
insert into auth.users (id, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000261', '{"username":"bq_push_a"}'),
  ('aaaaaaaa-0000-0000-0000-000000000262', '{"username":"bq_push_b"}');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000261', true);
select public.bq_save_push_subscription('https://push.example/ep1', 'k1', 'a1');
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000262', true);
do $$
begin
  -- B からは A の行は見えない。B が同じ endpoint で保存すると、B のものになる
  if (select count(*) from public.bq_push_subscriptions) <> 0 then raise exception 'A の行が見える'; end if;
  perform public.bq_save_push_subscription('https://push.example/ep1', 'k2', 'a2');
  if (select row(endpoint, p256dh, auth)::text from public.bq_push_subscriptions) <> row('https://push.example/ep1', 'k2', 'a2')::text then raise exception 'B に付けかわっていない'; end if;
  begin perform public.bq_save_push_subscription('', 'k', 'a'); raise exception '空の endpoint'; exception when invalid_parameter_value then null; end;
end $$;
reset role;
do $$
begin
  if (select count(*) from public.bq_push_subscriptions where endpoint = 'https://push.example/ep1') <> 1 then raise exception '行が増えた'; end if;
  if (select user_id from public.bq_push_subscriptions where endpoint = 'https://push.example/ep1') <> 'aaaaaaaa-0000-0000-0000-000000000262' then raise exception '持ち主'; end if;
end $$;
select '0026 push owner: OK';
rollback;
