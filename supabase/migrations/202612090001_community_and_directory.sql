begin;

-- Signup metadata and display names must never grant administrative access.
create or replace function public.protect_profile_admin_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if current_user <> 'postgres' and auth.uid() is not null and not public.is_super_admin(auth.uid()) then
    if tg_op = 'INSERT' then
      new.role := case when new.role in ('entrepreneur', 'entrepreneur_pending') then 'entrepreneur_pending' else 'visitor' end;
      new.status := case when new.role = 'entrepreneur_pending' then 'pending' else 'active' end;
      new.fee_paid := false;
      new.memo := '';
    else
      new.id := old.id;
      new.role := old.role;
      new.status := old.status;
      new.fee_paid := old.fee_paid;
      new.memo := old.memo;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_protect_admin_fields on public.profiles;
create trigger profiles_protect_admin_fields before insert or update on public.profiles
for each row execute function public.protect_profile_admin_fields();

create or replace function public.can_participate()
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid()
    and status = 'active' and role in ('entrepreneur', 'super_admin'));
$$;

create table public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references auth.users(id),
  author_name text not null default '',
  category text not null check (category in ('자유 게시판','동아리 소식','MOU 제안','콜라보 프로젝트','사업 정보')),
  title text not null check (char_length(title) between 1 and 120),
  body text not null check (char_length(body) between 1 and 10000),
  images text[] not null default '{}' check (cardinality(images) <= 5),
  created_at timestamptz not null default now()
);
create table public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  author_id uuid not null default auth.uid() references auth.users(id),
  author_name text not null default '',
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index on public.community_posts(created_at desc);
create index on public.community_comments(post_id, created_at);

create or replace function public.community_author()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.author_id := auth.uid();
    new.created_at := now();
  else
    new.author_id := old.author_id;
    new.created_at := old.created_at;
  end if;
  select name into new.author_name from public.profiles where id = new.author_id;
  return new;
end;
$$;
create trigger community_posts_author before insert or update on public.community_posts
for each row execute function public.community_author();
create trigger community_comments_author before insert or update on public.community_comments
for each row execute function public.community_author();

alter table public.community_posts enable row level security;
alter table public.community_comments enable row level security;
create policy posts_read on public.community_posts for select to anon, authenticated using (true);
create policy posts_create on public.community_posts for insert to authenticated with check (author_id = auth.uid() and public.can_participate());
create policy posts_edit on public.community_posts for update to authenticated
using ((author_id = auth.uid() and public.can_participate()) or public.is_super_admin(auth.uid()))
with check ((author_id = auth.uid() and public.can_participate()) or public.is_super_admin(auth.uid()));
create policy posts_delete on public.community_posts for delete to authenticated
using ((author_id = auth.uid() and public.can_participate()) or public.is_super_admin(auth.uid()));
create policy comments_read on public.community_comments for select to authenticated using (public.can_participate());
create policy comments_create on public.community_comments for insert to authenticated with check (author_id = auth.uid() and public.can_participate());
create policy comments_delete on public.community_comments for delete to authenticated
using ((author_id = auth.uid() and public.can_participate()) or public.is_super_admin(auth.uid()));

-- Public introductions are deliberately separate from private member profiles.
create table public.directory_entries (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('member', 'advisor')),
  name text not null check (char_length(name) between 1 and 80),
  organization text not null default '',
  specialty text not null default '',
  bio text not null check (char_length(bio) between 1 and 3000),
  photo_url text not null default '',
  website text not null default '' check (website = '' or website ~ '^https://'),
  consent_confirmed boolean not null default false,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  check (not published or consent_confirmed)
);
alter table public.directory_entries enable row level security;
create policy directory_read on public.directory_entries for select to anon, authenticated
using (published or public.is_super_admin(auth.uid()));
create policy directory_manage on public.directory_entries for all to authenticated
using (public.is_super_admin(auth.uid())) with check (public.is_super_admin(auth.uid()));
grant select on public.community_posts, public.community_comments, public.directory_entries to anon;
grant select, insert, update, delete on public.community_posts, public.community_comments, public.directory_entries to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('community-media','community-media',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
create policy community_media_insert on storage.objects for insert to authenticated
with check (bucket_id = 'community-media' and (storage.foldername(name))[1] = auth.uid()::text and public.can_participate());
create policy community_media_delete on storage.objects for delete to authenticated
using (bucket_id = 'community-media' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_super_admin(auth.uid())));
commit;
