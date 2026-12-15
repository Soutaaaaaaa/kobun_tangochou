-- 0029：設定は自分の行に保存でき、目標・通知の値を消さずに更新できる。形のおかしい値は入らない
begin;
insert into auth.users (id, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000291', '{"username":"kg_s1"}'),
  ('aaaaaaaa-0000-0000-0000-000000000292', '{"username":"kg_s2"}');
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000291', true);
insert into public.kg_prefs (user_id, daily_goal) values ('aaaaaaaa-0000-0000-0000-000000000291', 20);
-- アプリと同じ upsert（settings だけ送る）
insert into public.kg_prefs (user_id, settings) values ('aaaaaaaa-0000-0000-0000-000000000291', '{"theme":"yuki","fontSize":"l"}')
  on conflict (user_id) do update set settings = excluded.settings;
do $$
begin
  if (select daily_goal from public.kg_prefs) <> 20 then raise exception '目標が消えた'; end if;
  if (select settings->>'theme' from public.kg_prefs) <> 'yuki' then raise exception '設定が保存されていない'; end if;
  begin
    update public.kg_prefs set settings = '[1,2]';
    raise exception '配列が入った';
  exception when check_violation then null;
  end;
  begin
    update public.kg_prefs set settings = jsonb_build_object('x', repeat('a', 9000));
    raise exception '大きすぎる値が入った';
  exception when check_violation then null;
  end;
end $$;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000292', true);
do $$
begin
  if (select count(*) from public.kg_prefs) <> 0 then raise exception '他人の設定が見える'; end if;
end $$;
reset role;
rollback;
select '0029 kg settings sync: OK';
