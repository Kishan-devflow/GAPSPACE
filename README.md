# GapSpace

Responsive campus room availability and study-space booking application built with React, Vite, TypeScript, and Supabase.

> Landing-page previews and timetable examples are demonstration data. Admin-managed room listings and availability are loaded from Supabase.

## Run locally

```powershell
npm install
npm run dev
```

## Supabase setup

1. Copy `.env.example` to `.env.local` and add your Supabase project URL and publishable/anon key.
2. Run `supabase/migrations/0001_gapspace.sql` in the Supabase SQL Editor.
3. If you already ran `0001` before the API grants were added, also run `supabase/migrations/0002_api_grants.sql`.
4. Run `supabase/migrations/0003_google_profile_metadata.sql` to sync existing Google names and photos.
5. Run `supabase/migrations/0004_room_identity.sql` to enforce unique room numbers per building in existing projects.
6. Run `supabase/migrations/0005_active_room_visibility.sql` for secure, aggregate occupancy status in student room listings.
7. Run `supabase/seed.sql` to add labeled demonstration rooms.
8. In Supabase Authentication, enable Email and Google providers.
9. Add `http://localhost:5173/auth/callback` and your deployed `/auth/callback` URL to the allowed redirect URLs.
10. Add the `/reset-password` URLs to the allowed redirect list as well.
11. Configure Google OAuth with a Google Cloud OAuth client. In Google Cloud, authorize the Supabase Auth callback URL shown in the Supabase Google provider setup.

The migration creates a student profile after signup and always assigns new accounts the `student` role. Admin access is determined from `profiles.role`; the selected login tab never grants permissions. To provision an administrator, first create/verify the account, then promote that profile from the Supabase SQL Editor:

```sql
update public.profiles
set role = 'admin'
where email = 'admin@your-college.edu';
```

Students cannot update their own role. Never expose a Supabase service-role key in the frontend.

## Authentication and authorization

- Email/password and Google OAuth use the same Supabase Auth provider.
- Student and admin routes check the authenticated Supabase session and database profile.
- Unprovisioned Google users complete student onboarding.
- Password reset uses Supabase email recovery.
- Remember me stores the Supabase session for the selected browser persistence duration.

## Build and deployment

```powershell
npm run build
npm run preview
```

Deploy with Vercel's Vite preset. Configure the public Supabase URL/key as environment variables and add production callback/recovery URLs to Supabase Auth settings.
