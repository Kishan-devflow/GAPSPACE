do $$
begin
  if exists (
    select 1
    from public.rooms
    group by lower(btrim(building)), lower(btrim(room_number))
    having count(*) > 1
  ) then
    raise exception 'Duplicate room numbers exist within a building. Resolve duplicates before applying this migration.';
  end if;
end;
$$;

create unique index if not exists rooms_building_room_number_unique
  on public.rooms (lower(btrim(building)), lower(btrim(room_number)));
