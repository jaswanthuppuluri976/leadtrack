# Secure First Master Admin Setup Procedure

Project URL: `https://yhsxxeegpunszhkjeokk.supabase.co`

LeadTrack intentionally disables public self-registration. Follow this one-time procedure in your **Supabase Dashboard** to bootstrap the database and your first **Master Admin (Owner)** account.

## Step 1 – Run SQL Migrations & Seed (In Exact Order)
Go to **Supabase Dashboard → SQL Editor → New query**, paste and **Run** each file one by one:

1. `supabase/migrations/001_initial_schema.sql` — Creates all 14 CRM tables, indexes, constraints, and triggers.
2. `supabase/migrations/002_rls_and_functions.sql` — Enables RLS on all 14 tables, creates strict isolation policies, immutable stage-change RPC (`change_lead_stage`), `reassign_leads`, `check_duplicate_lead_mobile`, and `last_activity_at` triggers.
3. `supabase/seed.sql` — Inserts the 8 default pipeline stages, 6 sample products, and 6 default lead sources.
4. `supabase/migrations/003_verify_setup.sql` — Read-only verification query confirming all 14 tables, RLS flags, seed counts (`8`, `6`, `6`), RPCs, unique index `uq_leads_do_mobile`, and policies.

## Step 2 – Create the Master Admin Auth User
1. Go to **Authentication → Users → Add user → Create new user**.
2. Enter your owner email (e.g., `owner@leadtrack.example`) and a strong password (min 8 chars).
3. Check **Auto Confirm User**.
4. Click **Create user** and copy the generated **User UID (UUID)**.

## Step 3 – Insert the Master Admin Profile
In **SQL Editor**, replace `<AUTH_USER_UUID>`, name, email, and mobile, then run:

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

## Step 4 – Deploy the Edge Function (`admin-manage-user`)
Required for creating/deactivating Development Officers and Agents directly from the UI:

```bash
npm install -g supabase
supabase login
supabase link --project-ref yhsxxeegpunszhkjeokk
supabase functions deploy admin-manage-user
```

Supabase automatically injects `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` into the Edge Function runtime. **Never** put `SUPABASE_SERVICE_ROLE_KEY` into `leadtrack-frontend/.env` or any `VITE_*` variable.

## Step 5 – First Login & Verification
1. Start the frontend: `npm --prefix leadtrack-frontend run dev`.
2. Sign in at `http://localhost:5173/login` with your Master Admin email and password.
3. Confirm all 8 default stages appear under **Stages**, 6 products under **Products**, and 6 lead sources under **Lead Sources**.
4. Create a test Development Officer and Agent from **DO Management** and **Agent Management**.
