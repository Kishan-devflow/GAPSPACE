create or replace function public.get_active_room_ids()
returns table(room_id uuid) language sql stable security definer set search_path = public as $$
  select checkin.room_id
  from public.check_ins as checkin
  where checkin.status = 'active';
$$;

revoke all on function public.get_active_room_ids() from public, anon;
grant execute on function public.get_active_room_ids() to authenticated;
