create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references auth.users(id) on delete set null,
  title text not null,
  category text not null default '협회 공지사항',
  author text not null,
  excerpt text not null default '',
  content text not null,
  image_url text not null default '',
  pinned boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.notices enable row level security;
drop policy if exists "notices_public_read" on public.notices;
create policy "notices_public_read" on public.notices for select to anon, authenticated using (true);
drop policy if exists "notices_member_insert" on public.notices;
create policy "notices_member_insert" on public.notices for insert to authenticated
  with check (author_id = auth.uid() and public.can_participate());
drop policy if exists "notices_author_update" on public.notices;
create policy "notices_author_update" on public.notices for update to authenticated
  using (author_id = auth.uid() or public.is_super_admin(auth.uid()))
  with check (author_id = auth.uid() or public.is_super_admin(auth.uid()));
drop policy if exists "notices_author_delete" on public.notices;
create policy "notices_author_delete" on public.notices for delete to authenticated
  using (author_id = auth.uid() or public.is_super_admin(auth.uid()));
grant select on public.notices to anon, authenticated;
grant insert, update, delete on public.notices to authenticated;
