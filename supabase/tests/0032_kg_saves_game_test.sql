-- 0032：百鬼夜行モードの記録（game:…）が入り、知らない名前は今までどおり断る
begin;
insert into auth.users (id, raw_user_meta_data) values ('aaaaaaaa-0000-0000-0000-000000000321', '{"username":"kg_g1"}');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000321', true);
insert into public.kg_saves (user_id, key, value) values
  ('aaaaaaaa-0000-0000-0000-000000000321', 'game:hyakki', '{"stage":1}'),
  ('aaaaaaaa-0000-0000-0000-000000000321', 'session:x', '1'),
  ('aaaaaaaa-0000-0000-0000-000000000321', 'ta-best:x', '1');
do $$
begin
  if (select count(*) from public.kg_saves) <> 3 then raise exception '入っていない'; end if;
  begin
    insert into public.kg_saves (user_id, key, value) values ('aaaaaaaa-0000-0000-0000-000000000321', 'other:x', '1');
    raise exception '知らない名前が入った';
  exception when check_violation then null;
  end;
end $$;
reset role;
rollback;
select '0032 kg saves game: OK';
