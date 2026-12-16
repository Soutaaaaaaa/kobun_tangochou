-- 0031：中断中の学習・自己ベストは自分の行だけ読み書きでき、決まった名前と大きさのものしか入らない
begin;
insert into auth.users (id, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000301', '{"username":"kg_y1"}'),
  ('aaaaaaaa-0000-0000-0000-000000000302', '{"username":"kg_y2"}');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000301', true);
insert into public.kg_saves (user_id, key, value) values
  ('aaaaaaaa-0000-0000-0000-000000000301', 'session:review:kobun400', '{"kind":"cards","i":3,"total":40,"at":1}'),
  ('aaaaaaaa-0000-0000-0000-000000000301', 'ta-best:kobun400:normal', '12');
-- アプリと同じ upsert
insert into public.kg_saves (user_id, key, value) values ('aaaaaaaa-0000-0000-0000-000000000301', 'ta-best:kobun400:normal', '15')
  on conflict (user_id, key) do update set value = excluded.value, updated_at = now();
do $$
begin
  if (select value from public.kg_saves where key = 'ta-best:kobun400:normal') <> '15'::jsonb then raise exception '更新されていない'; end if;
  begin
    insert into public.kg_saves (user_id, key, value) values ('aaaaaaaa-0000-0000-0000-000000000301', 'other:x', '1');
    raise exception '知らない名前が入った';
  exception when check_violation then null;
  end;
  begin
    insert into public.kg_saves (user_id, key, value) values ('aaaaaaaa-0000-0000-0000-000000000301', 'session:big', jsonb_build_object('x', repeat('a', 70000)));
    raise exception '大きすぎる値が入った';
  exception when check_violation then null;
  end;
  begin
    insert into public.kg_saves (user_id, key, value) values ('aaaaaaaa-0000-0000-0000-000000000302', 'session:x', '1');
    raise exception '他人の行を作れた';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000302', true);
do $$
begin
  if (select count(*) from public.kg_saves) <> 0 then raise exception '他人の記録が見える'; end if;
end $$;
reset role;
rollback;
select '0031 kg saves: OK';
