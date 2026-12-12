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

update public.profiles as profile
set
  full_name = case
    when profile.full_name is null
      or btrim(profile.full_name) = ''
      or profile.full_name = 'GapSpace Student'
    then coalesce(
      nullif(auth_user.raw_user_meta_data ->> 'full_name', ''),
      nullif(auth_user.raw_user_meta_data ->> 'name', ''),
      profile.full_name
    )
    else profile.full_name
  end,
  avatar_url = coalesce(
    nullif(profile.avatar_url, ''),
    nullif(auth_user.raw_user_meta_data ->> 'avatar_url', ''),
    nullif(auth_user.raw_user_meta_data ->> 'picture', '')
  )
from auth.users as auth_user
where profile.id = auth_user.id;
