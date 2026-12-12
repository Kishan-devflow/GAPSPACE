-- GapSpace demonstration data.
-- Replace these records with actual college room and timetable data before production use.

create extension if not exists pgcrypto;

insert into buildings (building_name, description) values
  ('A Block', 'Primary academic building'),
  ('Technology Block', 'Computer laboratories and classrooms'),
  ('Science Block', 'Science classrooms and laboratories')
on conflict do nothing;

insert into rooms (room_number, building, floor, capacity, has_sockets, has_fan, has_ac, has_whiteboard, qr_token, is_blocked)
values
  ('204', 'A Block', 2, 32, true, true, true, true, 'GAP-204-DEMO', false),
  ('Lab 3B', 'Technology Block', 3, 24, true, true, true, true, 'GAP-LAB3B-DEMO', false),
  ('110', 'A Block', 1, 40, true, true, false, true, 'GAP-110-DEMO', false),
  ('301', 'Science Block', 3, 28, true, false, true, true, 'GAP-301-DEMO', false)
on conflict (qr_token) do nothing;
