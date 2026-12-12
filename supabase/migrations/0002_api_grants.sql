-- Apply after 0001 if the schema already exists but API roles lack SQL privileges.
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on public.profiles to authenticated;
grant select on public.buildings to authenticated;
grant select, insert, update, delete on public.rooms, public.timetables, public.check_ins, public.room_blocks to authenticated;
grant select, update on public.notifications to authenticated;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
revoke all on function public.create_room_checkin(uuid, timestamptz) from public, anon;
grant execute on function public.create_room_checkin(uuid, timestamptz) to authenticated;
revoke all on function public.checkout_room(uuid) from public, anon;
grant execute on function public.checkout_room(uuid) to authenticated;
revoke all on function public.expire_old_checkins() from public, anon, authenticated;
grant execute on function public.expire_old_checkins() to service_role;
