create table if not exists public.site_sections (
  id text primary key,
  page text not null,
  area text not null,
  title text not null default '',
  subtitle text not null default '',
  body text not null default '',
  image_url text not null default '',
  cta_label text not null default '',
  cta_href text not null default '/',
  status text not null default 'published' check (status in ('published', 'draft', 'hidden')),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

alter table public.site_sections enable row level security;

drop policy if exists "site_sections_public_read" on public.site_sections;
create policy "site_sections_public_read" on public.site_sections
  for select to anon, authenticated
  using (status = 'published' or public.is_super_admin(auth.uid()));

drop policy if exists "site_sections_admin_insert" on public.site_sections;
create policy "site_sections_admin_insert" on public.site_sections
  for insert to authenticated
  with check (public.is_super_admin(auth.uid()));

drop policy if exists "site_sections_admin_update" on public.site_sections;
create policy "site_sections_admin_update" on public.site_sections
  for update to authenticated
  using (public.is_super_admin(auth.uid()))
  with check (public.is_super_admin(auth.uid()));

drop policy if exists "site_sections_admin_delete" on public.site_sections;
create policy "site_sections_admin_delete" on public.site_sections
  for delete to authenticated
  using (public.is_super_admin(auth.uid()));

grant select on public.site_sections to anon, authenticated;
grant insert, update, delete on public.site_sections to authenticated;
