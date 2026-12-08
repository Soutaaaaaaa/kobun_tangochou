-- 管理者が、パスワードを忘れた人のパスワードを再設定できるようにする。
-- このアプリはメールを使わない（アカウント名でログイン）ので、メールでのリセットができない。
-- サービスロールキー（秘密鍵）はアプリに置かない方針なので、代わりにこの関数で再設定する。
-- 何度実行しても問題ありません。

-- パスワードのハッシュ化に使う（Supabase では extensions スキーマに入っている）
create extension if not exists pgcrypto with schema extensions;

-- 管理者だけが呼べる。ほかの人が呼ぶと例外。
-- auth.users のパスワード（bcrypt ハッシュ）を直接書き換える。GoTrue は bcrypt なのでこれでログインできる。
create or replace function public.admin_reset_password(p_user uuid, p_password text)
returns void
language plpgsql
security definer
set search_path = public, extensions, auth
as $$
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_password is null or length(p_password) < 6 then
    raise exception 'password too short' using errcode = '22023';
  end if;
  if not exists (select 1 from auth.users where id = p_user) then
    raise exception 'user not found' using errcode = 'P0002';
  end if;
  update auth.users
  set encrypted_password = crypt(p_password, gen_salt('bf')),
      updated_at = now()
  where id = p_user;
end;
$$;

revoke all on function public.admin_reset_password(uuid, text) from public;
grant execute on function public.admin_reset_password(uuid, text) to authenticated;

notify pgrst, 'reload schema';
