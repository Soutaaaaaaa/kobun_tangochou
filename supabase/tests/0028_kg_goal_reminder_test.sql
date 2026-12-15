-- 0028：目標・通知の設定は自分の行だけ。通知の登録はログインし直した人へ付けかわる
begin;
insert into auth.users (id, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000281', '{"username":"kg_a"}'),
  ('aaaaaaaa-0000-0000-0000-000000000282', '{"username":"kg_b"}');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000281', true);
insert into public.kg_prefs (user_id, daily_goal, remind_enabled, remind_min) values ('aaaaaaaa-0000-0000-0000-000000000281', 30, true, 1290);
select public.kg_save_push_subscription('https://push.example/kg1', 'k1', 'a1');
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000282', true);
do $$
begin
  if (select count(*) from public.kg_prefs) <> 0 then raise exception 'A の設定が見える'; end if;
  begin
    insert into public.kg_prefs (user_id, daily_goal) values ('aaaaaaaa-0000-0000-0000-000000000281', 5);
    raise exception '他人の行を作れた';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.kg_prefs (user_id, daily_goal) values ('aaaaaaaa-0000-0000-0000-000000000282', -1);
    raise exception '負の目標';
  exception when check_violation then null;
  end;
  perform public.kg_save_push_subscription('https://push.example/kg1', 'k2', 'a2');
  if (select count(*) from public.kg_push_subscriptions) <> 1 then raise exception 'B に付けかわっていない'; end if;
end $$;
reset role;
do $$
begin
  if (select user_id from public.kg_push_subscriptions where endpoint = 'https://push.example/kg1') <> 'aaaaaaaa-0000-0000-0000-000000000282' then raise exception '持ち主'; end if;
  if (select count(*) from public.bq_push_subscriptions where endpoint = 'https://push.example/kg1') <> 0 then raise exception '勉強クエストに混ざった'; end if;
end $$;
select '0028 kg goal reminder: OK';
rollback;
