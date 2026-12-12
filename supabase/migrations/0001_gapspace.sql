create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  student_id text unique,
  department text,
  semester integer,
  role text not null default 'student' check (role in ('student','admin')),
  avatar_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.buildings (
  id uuid primary key default gen_random_uuid(),
  building_name text not null unique,
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  room_number text not null,
  building text not null,
  floor integer not null default 0,
  capacity integer not null default 1,
  description text,
  has_sockets boolean not null default false,
  has_fan boolean not null default false,
  has_ac boolean not null default false,
  has_whiteboard boolean not null default false,
  qr_token text not null unique,
  is_blocked boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.timetables (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  subject text not null,
  faculty text,
  day_of_week integer not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null,
  created_at timestamptz not null default now(),
  check (end_time > start_time)
);

create table if not exists public.check_ins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  check_in_time timestamptz not null default now(),
  expected_checkout_time timestamptz not null,
  actual_checkout_time timestamptz,
  status text not null default 'active' check (status in ('active','completed','expired','cancelled')),
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  type text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.room_blocks (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  reason text,
  start_time timestamptz not null,
  end_time timestamptz not null,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create unique index if not exists one_active_checkin_per_student
  on public.check_ins(user_id) where status = 'active';
create unique index if not exists one_active_checkin_per_room
  on public.check_ins(room_id) where status = 'active';
create unique index if not exists rooms_building_room_number_unique
  on public.rooms (lower(btrim(building)), lower(btrim(room_number)));
create index if not exists timetables_room_day on public.timetables(room_id, day_of_week, start_time);
create index if not exists notifications_user on public.notifications(user_id, created_at desc);

create or replace function public.get_active_room_ids()
returns table(room_id uuid) language sql stable security definer set search_path = public as $$
  select checkin.room_id
  from public.check_ins as checkin
  where checkin.status = 'active';
$$;

alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.timetables enable row level security;
alter table public.check_ins enable row level security;
alter table public.notifications enable row level security;
alter table public.buildings enable row level security;
alter table public.room_blocks enable row level security;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.protect_profile_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.role := 'student';
    elsif new.role is distinct from old.role then
      raise exception 'Only an administrator can change account roles';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role
before insert or update of role on public.profiles
for each row execute function public.protect_profile_role();

create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email, student_id, department, semester, avatar_url, role)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', '')
    ),
    new.email,
    nullif(new.raw_user_meta_data ->> 'student_id', ''),
    nullif(new.raw_user_meta_data ->> 'department', ''),
    nullif(new.raw_user_meta_data ->> 'semester', '')::integer,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'avatar_url', ''),
      nullif(new.raw_user_meta_data ->> 'picture', '')
    ),
    'student'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();

create policy "profiles_read_own" on public.profiles for select using (auth.uid() = id or public.is_admin());
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id)
  with check (auth.uid() = id);
create policy "profiles_admin_manage" on public.profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "rooms_read" on public.rooms for select to authenticated using (true);
create policy "rooms_admin" on public.rooms for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "timetables_read" on public.timetables for select to authenticated using (true);
create policy "timetables_admin" on public.timetables for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "checkins_read" on public.check_ins for select using (auth.uid() = user_id or public.is_admin());
create policy "checkins_insert" on public.check_ins for insert with check (auth.uid() = user_id);
create policy "checkins_update" on public.check_ins for update using (auth.uid() = user_id or public.is_admin());
create policy "notifications_read" on public.notifications for select using (auth.uid() = user_id);
create policy "notifications_update" on public.notifications for update using (auth.uid() = user_id);
create policy "buildings_read" on public.buildings for select to authenticated using (true);
create policy "blocks_read" on public.room_blocks for select to authenticated using (true);
create policy "blocks_admin" on public.room_blocks for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on public.profiles to authenticated;
grant select on public.buildings to authenticated;
grant select, insert, update, delete on public.rooms, public.timetables, public.check_ins, public.room_blocks to authenticated;
grant select, update on public.notifications to authenticated;

create or replace function public.create_room_checkin(p_room_id uuid, p_expected_checkout timestamptz)
returns public.check_ins language plpgsql security definer set search_path = public as $$
declare v_checkin public.check_ins;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if exists(select 1 from public.check_ins where user_id = auth.uid() and status = 'active') then
    raise exception 'You already have an active room session';
  end if;
  if exists(select 1 from public.check_ins where room_id = p_room_id and status = 'active') then
    raise exception 'Room is already occupied';
  end if;
  if exists(select 1 from public.rooms where id = p_room_id and is_blocked) then
    raise exception 'Room is administratively blocked';
  end if;
  insert into public.check_ins(user_id, room_id, expected_checkout_time)
  values (auth.uid(), p_room_id, p_expected_checkout)
  returning * into v_checkin;
  return v_checkin;
end;
$$;

create or replace function public.checkout_room(p_checkin_id uuid)
returns public.check_ins language plpgsql security definer set search_path = public as $$
declare v_checkin public.check_ins;
begin
  update public.check_ins set status = 'completed', actual_checkout_time = now()
  where id = p_checkin_id and user_id = auth.uid() and status = 'active'
  returning * into v_checkin;
  if v_checkin.id is null then raise exception 'Active check-in not found'; end if;
  return v_checkin;
end;
$$;

create or replace function public.expire_old_checkins()
returns integer language plpgsql security definer set search_path = public as $$
declare v_count integer;
begin
  update public.check_ins set status = 'expired', actual_checkout_time = now()
  where status = 'active' and expected_checkout_time <= now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
revoke all on function public.create_room_checkin(uuid, timestamptz) from public, anon;
grant execute on function public.create_room_checkin(uuid, timestamptz) to authenticated;
revoke all on function public.checkout_room(uuid) from public, anon;
grant execute on function public.checkout_room(uuid) to authenticated;
revoke all on function public.expire_old_checkins() from public, anon, authenticated;
grant execute on function public.expire_old_checkins() to service_role;
revoke all on function public.get_active_room_ids() from public, anon;
grant execute on function public.get_active_room_ids() to authenticated;
