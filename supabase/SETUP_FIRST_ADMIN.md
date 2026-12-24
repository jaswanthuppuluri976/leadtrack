# Secure First Master Admin Setup Procedure

LeadTrack intentionally disables public self-registration. Follow this controlled, one-time procedure to bootstrap the first **Master Admin (Owner)** account in Supabase.

## Step 1 – Run Migrations & Seed
In your Supabase Dashboard → **SQL Editor**, run these files in exact order:
1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_rls_and_functions.sql`
3. `supabase/seed.sql`

## Step 2 – Create the Auth User via Supabase Dashboard
1. Go to **Authentication → Users → Add user → Create new user**.
2. Enter the owner's email (e.g., `owner@leadtrack.example`) and a strong temporary password.
3. Check **Auto Confirm User**.
4. Copy the generated user **UUID**.

## Step 3 – Assign the Master Admin Profile (SQL Editor)
Replace `<AUTH_USER_UUID>`, name, email, and mobile below, then run:

```sql
INSERT INTO public.profiles (id, full_name, email, mobile, role, is_active)
VALUES (
  '<AUTH_USER_UUID>',
  'System Owner',
  'owner@leadtrack.example',
  '9876543210',
  'master_admin',
  true
);
```

## Step 4 – Deploy the Edge Function (Recommended for Account Provisioning)
```bash
supabase functions deploy admin-manage-user
```
The Edge Function reads `SUPABASE_SERVICE_ROLE_KEY` exclusively in Supabase's server-side runtime. Never expose the service role key in `leadtrack-frontend/.env` or any `VITE_*` variable.

## Step 5 – First Login & Password Rotation
1. Sign in at `/login` with the Master Admin credentials.
2. Open **Settings** and immediately change the temporary password.
3. Create Development Officers and Agents from **DO Management** and **Agent Management**.
