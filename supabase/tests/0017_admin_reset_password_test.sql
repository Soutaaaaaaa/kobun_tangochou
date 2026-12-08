-- 管理者のパスワード再設定（admin_reset_password）のテスト。失敗は raise exception で止める
begin;

-- 本物の Supabase の auth.users にある列を、テスト用の最小 auth.users に足す
alter table auth.users add column if not exists encrypted_password text;
alter table auth.users add column if not exists updated_at timestamptz;

-- 管理者 adm と、ふつうの人 usr（trigger で profiles が作られる）
insert into auth.users (id, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000017', '{"username":"adm17"}'),
  ('bbbbbbbb-0000-0000-0000-000000000017', '{"username":"usr17"}');
update public.profiles set is_admin = true where id = 'aaaaaaaa-0000-0000-0000-000000000017';

-- ふつうの人は、管理者用の関数を呼べない
set local role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000017', true);
do $$ begin
  begin
    perform public.admin_reset_password('bbbbbbbb-0000-0000-0000-000000000017', 'newpass1');
    raise exception '管理者でない人が再設定できてしまった';
  exception when insufficient_privilege then null;
  end;
end $$;

-- 管理者は、ほかの人のパスワードを再設定できる
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000017', true);
select public.admin_reset_password('bbbbbbbb-0000-0000-0000-000000000017', 'newpass1');
-- 確認のため auth.users を直接読む（ふつうの人は読めないので、いったん権限のあるロールに戻す）
reset role;
do $$
declare
  h text;
begin
  select encrypted_password into h from auth.users where id = 'bbbbbbbb-0000-0000-0000-000000000017';
  if h is null then raise exception 'パスワードが保存されていない'; end if;
  -- bcrypt ハッシュとして、新しいパスワードと一致する（GoTrue と同じ照合）
  if h <> crypt('newpass1', h) then raise exception '新しいパスワードで照合できない'; end if;
  if h = crypt('wrongpass', h) then raise exception '違うパスワードでも通ってしまう'; end if;
end $$;
-- 管理者（authenticated）に戻す
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000017', true);

-- 短すぎるパスワードは受け付けない
do $$ begin
  begin
    perform public.admin_reset_password('bbbbbbbb-0000-0000-0000-000000000017', 'abc');
    raise exception '短いパスワードが通ってしまった';
  exception when others then
    if sqlstate <> '22023' then raise; end if;
  end;
end $$;

-- いない人を指定したらエラー
do $$ begin
  begin
    perform public.admin_reset_password('cccccccc-0000-0000-0000-000000000017', 'newpass1');
    raise exception 'いない人の再設定が通ってしまった';
  exception when others then
    if sqlstate <> 'P0002' then raise; end if;
  end;
end $$;

rollback;
\echo 0017 admin reset password: OK
