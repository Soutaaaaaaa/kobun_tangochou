-- 勉強クエスト：同じ端末（ブラウザ）でログインし直したとき、通知の登録を今の人へ付けかえる。
-- 通知の登録（endpoint）はブラウザごとに1つなので、前にログインしていた人の行が残っていると、
-- 今の人は「通知をオンにする」が RLS で失敗し、前の人の通知がこの端末に届いてしまう。
create or replace function public.bq_save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not authenticated'; end if;
  if coalesce(p_endpoint, '') = '' or coalesce(p_p256dh, '') = '' or coalesce(p_auth, '') = '' then
    raise exception 'invalid subscription' using errcode = '22023';
  end if;
  insert into public.bq_push_subscriptions (user_id, endpoint, p256dh, auth)
  values (uid, p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;

revoke all on function public.bq_save_push_subscription(text, text, text) from public, anon;
grant execute on function public.bq_save_push_subscription(text, text, text) to authenticated;
