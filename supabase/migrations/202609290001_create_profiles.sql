create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  name text not null default '',
  brand text not null default '',
  phone text not null default '',
  role text not null default 'visitor' check (role in ('super_admin', 'entrepreneur', 'entrepreneur_pending', 'visitor')),
  status text not null default 'active' check (status in ('active', 'pending', 'paused', 'left')),
  fee_paid boolean not null default false,
  joined_at date not null default current_date,
  memo text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
add constraint profiles_role_check
check (role in ('super_admin', 'entrepreneur', 'entrepreneur_pending', 'visitor'));

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row
execute function public.set_updated_at();

create or replace function public.is_super_admin(user_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = user_id
      and role = 'super_admin'
      and status = 'active'
  );
$$;

create or replace function public.protect_profile_admin_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_super_admin(auth.uid()) then
    new.role = old.role;
    new.status = old.status;
    new.fee_paid = old.fee_paid;
    new.memo = old.memo;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_protect_admin_fields on public.profiles;
create trigger profiles_protect_admin_fields
before update on public.profiles
for each row
execute function public.protect_profile_admin_fields();

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own_or_super_admin" on public.profiles;
create policy "profiles_select_own_or_super_admin"
on public.profiles
for select
to authenticated
using (auth.uid() = id or public.is_super_admin(auth.uid()));

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
on public.profiles
for insert
to authenticated
with check (auth.uid() = id);

drop policy if exists "profiles_update_own_basic_or_super_admin" on public.profiles;
create policy "profiles_update_own_basic_or_super_admin"
on public.profiles
for update
to authenticated
using (auth.uid() = id or public.is_super_admin(auth.uid()))
with check (auth.uid() = id or public.is_super_admin(auth.uid()));

drop policy if exists "profiles_delete_super_admin" on public.profiles;
create policy "profiles_delete_super_admin"
on public.profiles
for delete
to authenticated
using (public.is_super_admin(auth.uid()));
