-- 勉強クエスト：ほかの人の週の表を見る（申請して、相手が許可したら見るだけ）
-- 何度実行しても同じ結果になるように書く
--
-- owner  = 予定を見せる人（申請された人）
-- viewer = 予定を見たい人（申請した人）
-- 見えるのは owner の週の予定（科目名・色・時刻・クリアしたか・書き込み）だけ。設定・記録・教材の一覧は見えない。
-- テーブルは直接書き換えられない。申請・許可・取り消しは下の関数だけで行う。

create table if not exists public.bq_shares (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  viewer_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  unique (owner_id, viewer_id),
  check (owner_id <> viewer_id)
);
create index if not exists bq_shares_viewer on public.bq_shares (viewer_id);

alter table public.bq_shares enable row level security;
drop policy if exists "bq_shares: parties read" on public.bq_shares;
create policy "bq_shares: parties read" on public.bq_shares
  for select to authenticated using (auth.uid() = owner_id or auth.uid() = viewer_id);
grant select on public.bq_shares to authenticated;

-- 見せてもらう申請（相手のアカウント名で）。もう申請している・許可されているときはそのまま
create or replace function public.bq_share_request(p_username text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  target uuid;
begin
  if uid is null then raise exception 'not authenticated'; end if;
  select id into target from public.profiles where username = lower(trim(p_username));
  if target is null then raise exception 'user not found' using errcode = 'P0002'; end if;
  if target = uid then raise exception 'cannot share with yourself' using errcode = '22023'; end if;
  -- 申請をためこませない（待っている申請は1人50件まで）
  if (select count(*) from public.bq_shares where viewer_id = uid and status = 'pending') >= 50 then
    raise exception 'too many requests' using errcode = '54000';
  end if;
  insert into public.bq_shares (owner_id, viewer_id) values (target, uid)
  on conflict (owner_id, viewer_id) do nothing;
end;
$$;

-- 自分に関係する申請と許可の一覧。
-- direction = 'see'  … 自分が相手の予定を見る（自分が申請した）
-- direction = 'show' … 相手が自分の予定を見る（相手から申請された）
create or replace function public.bq_share_list()
returns table (id uuid, direction text, user_id uuid, username text, status text, created_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select s.id, 'see'::text, s.owner_id, p.username, s.status, s.created_at
  from public.bq_shares s join public.profiles p on p.id = s.owner_id
  where s.viewer_id = auth.uid()
  union all
  select s.id, 'show'::text, s.viewer_id, p.username, s.status, s.created_at
  from public.bq_shares s join public.profiles p on p.id = s.viewer_id
  where s.owner_id = auth.uid()
  order by 6 desc
$$;

-- 申請を許可する（申請された本人だけ）
create or replace function public.bq_share_accept(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  update public.bq_shares set status = 'accepted', accepted_at = now()
  where id = p_id and owner_id = auth.uid() and status = 'pending';
  if not found then raise exception 'share not found' using errcode = 'P0002'; end if;
end;
$$;

-- 断る・許可をやめる・申請を取り下げる・見るのをやめる（どちらの側からでも）
create or replace function public.bq_share_remove(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  delete from public.bq_shares where id = p_id and (owner_id = auth.uid() or viewer_id = auth.uid());
end;
$$;

-- 許可してくれた人の、ある週の予定。許可されていなければ null
create or replace function public.bq_shared_week(p_owner uuid, p_week_start date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not authenticated'; end if;
  if not exists (select 1 from public.bq_shares where owner_id = p_owner and viewer_id = uid and status = 'accepted') then
    return null;
  end if;
  return jsonb_build_object(
    'username', (select username from public.profiles where id = p_owner),
    'weekStart', p_week_start,
    'targetMinutes', (select target_minutes from public.bq_weeks where user_id = p_owner and week_start = p_week_start),
    'blocks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id,
        'date', b.date,
        'start', b.start_min,
        'end', b.end_min,
        'subjectName', s.name,
        'color', s.color,
        'kind', b.kind,
        'status', b.status,
        'pinned', b.pinned,
        'note', b.note,
        'materialName', m.name,
        'materialUnit', m.unit,
        'rangeFrom', b.range_from,
        'rangeTo', b.range_to,
        'itemLabel', (select i ->> 'label' from jsonb_array_elements(coalesce(m.items, '[]'::jsonb)) i where (i ->> 'no')::int = b.range_to limit 1)
      ) order by b.date, b.start_min)
      from public.bq_blocks b
      join public.bq_subjects s on s.id = b.subject_id
      left join public.bq_materials m on m.id = b.material_id
      where b.user_id = p_owner and b.week_start = p_week_start
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.bq_share_request(text) from public, anon;
revoke all on function public.bq_share_list() from public, anon;
revoke all on function public.bq_share_accept(uuid) from public, anon;
revoke all on function public.bq_share_remove(uuid) from public, anon;
revoke all on function public.bq_shared_week(uuid, date) from public, anon;
grant execute on function public.bq_share_request(text) to authenticated;
grant execute on function public.bq_share_list() to authenticated;
grant execute on function public.bq_share_accept(uuid) to authenticated;
grant execute on function public.bq_share_remove(uuid) to authenticated;
grant execute on function public.bq_shared_week(uuid, date) to authenticated;

notify pgrst, 'reload schema';
