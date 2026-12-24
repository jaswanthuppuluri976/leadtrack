# LeadTrack – Enterprise Lead & Team Performance CRM

**Bluconn Internship Program – Round 2**

LeadTrack is a responsive, mobile-first Progressive Web Application (PWA) built for managing customer leads, tracking pipeline stage history, organizing meetings and follow-ups, monitoring agent performance, and managing monthly business targets across three strictly isolated roles:

1. **Master Admin (Owner)** – Full visibility across all Development Officers, agents (including direct agents), leads, meetings, targets, configurable stages, products, lead sources, and analytics.
2. **Admin (Development Officer / DO)** – Manages strictly their own team's agents, leads, monthly targets, stale leads, meeting requests, lead reassignment, and team reports.
3. **Agent** – Mobile-first field experience for adding leads (with offline queue support), updating stages, logging visits, scheduling follow-ups, requesting DO/Admin meetings, and tracking personal monthly targets.

> **Important Compliance Note**: LeadTrack uses a custom LeadTrack identity and dummy sample data only. It does **not** use any official LIC branding/logo, premium calculation, payment processing, SMS/WhatsApp integration, or public self-registration.

---

## Tech Stack

- **Frontend**: React 18, TypeScript (strict mode), Vite, React Router DOM v6, Tailwind CSS, Lucide React, Recharts
- **Backend**: Supabase (PostgreSQL, Auth, Row Level Security, Security-Definer RPCs, Edge Function)
- **PWA**: Web App Manifest, Service Worker (`public/sw.js`), PNG/SVG icons, install prompt, offline lead queue with idempotent sync & logout guard
- **Deployment**: Vercel (`vercel.json` included)

---

## Folder Structure

```text
bluconn/
├── leadtrack-frontend/
│   ├── public/
│   │   ├── icons/ (icon.svg, icon-192.png, icon-512.png, icon-maskable-512.png)
│   │   ├── manifest.json
│   │   ├── sw.js
│   │   └── favicon.ico
│   ├── src/
│   │   ├── components/ (common, leads, dashboard, meetings)
│   │   ├── layouts/ (AuthLayout, MasterAdminLayout, DOLayout, AgentLayout)
│   │   ├── pages/ (auth, master-admin, do-admin, agent, shared)
│   │   ├── services/ (auth, lead, agent, meeting, target, report, config, notification)
│   │   ├── context/ (AuthContext, ToastContext)
│   │   ├── hooks/ (usePWAInstall)
│   │   ├── lib/ (supabase, offlineQueue, demoStore)
│   │   ├── routes/ (AppRoutes)
│   │   ├── types/
│   │   └── utils/ (dateIST, formatters, roles)
│   ├── tests/
│   ├── .env.example
│   ├── vercel.json
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
└── supabase/
    ├── migrations/
    │   ├── 001_initial_schema.sql
    │   └── 002_rls_and_functions.sql
    ├── functions/
    │   └── admin-manage-user/index.ts
    ├── seed.sql
    └── SETUP_FIRST_ADMIN.md
```

---

## Quick Start (Local Development)

```bash
cd leadtrack-frontend
npm install
npm run dev
```

Production build:

```bash
npm run build
```

Run business-logic unit tests:

```bash
npm run test:logic
```

---

## Backend Setup (Supabase)

1. Create a new Supabase project.
2. Run SQL files in exact order in **Supabase SQL Editor**:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rls_and_functions.sql`
   - `supabase/seed.sql`
3. Follow [SETUP_FIRST_ADMIN.md](./supabase/SETUP_FIRST_ADMIN.md) to create the first Master Admin account securely (no public registration).
4. Deploy the server-side user provisioning Edge Function:
   ```bash
   supabase functions deploy admin-manage-user
   ```
5. Copy `leadtrack-frontend/.env.example` to `leadtrack-frontend/.env` and set:
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```
   **Never** place `SUPABASE_SERVICE_ROLE_KEY` in frontend `.env` or code.

---

## Local Demo Mode (Immediate Evaluation Without Env Vars)

When `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are **not** configured, LeadTrack activates **Local Demo Mode** backed by persistent `localStorage` with identical role isolation, DO boundaries, duplicate mobile blocking, immutable stage history, target calculations, and IST reporting.

Sample accounts (password for all: `Password@123`):
- **Master Admin**: `owner@leadtrack.demo`
- **DO Admin – North Zone**: `arjun.do@leadtrack.demo`
- **DO Admin – South Zone**: `meera.do@leadtrack.demo`
- **Agent (North – Rohit Verma)**: `rohit.agent@leadtrack.demo`
- **Agent (South – Kavita Joshi)**: `kavita.agent@leadtrack.demo`

Setting the Supabase environment variables completely disables Demo Mode and routes 100% of requests through live Supabase Auth + PostgreSQL + RLS.

---

## Vercel Deployment

1. Push the repository to GitHub/GitLab.
2. Import the repo in **Vercel** and set **Root Directory** to `leadtrack-frontend`.
3. Framework preset: **Vite** (`npm run build`, output directory `dist`).
4. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel Environment Variables.
5. Deploy! `vercel.json` handles SPA route rewrites and service worker cache headers.

---

## Verification Matrix (25 Required Scenarios)

| # | Scenario | Enforced In |
|---|---|---|
| 1 | Valid login opens correct role dashboard | `Login.tsx`, `roles.ts`, `AppRoutes.tsx` |
| 2 | Invalid login denies access | `authService.ts` + Supabase Auth |
| 3 | DO can create an Agent | `MyAgents.tsx`, `agentService.ts`, Edge Function |
| 4 | Newly created Agent belongs to correct DO | `agentService.ts` forces `ctx.doRecord.id` + RLS check |
| 5 | Deactivated Agent loses access | `authService.ts`, RLS `is_active_user()`, Edge Function ban |
| 6 | Leads remain after Agent deactivation | Soft deactivation preserves all leads & FK `RESTRICT` |
| 7 | Reassignment preserves history | `reassign_leads` RPC + immutable `lead_stage_history` trigger |
| 8 | DO A cannot see DO B's leads | RLS `leads_select_scope` + `leadService.ts` |
| 9 | DO A cannot access DO B's lead via URL | `getLeadById` + RLS returns not found / forbidden |
| 10 | Agent cannot access admin functionality | Route guards + RLS + RPC role checks |
| 11 | Master Admin views all authorized data | `master_admin` RLS policies |
| 12 | New lead enters first active stage | `createLead` sorts active open stages by `sort_order` |
| 13 | Invalid mobile numbers show validation error | `LeadForm.tsx` + `isValidMobile()` |
| 14 | Duplicate mobile within DO team blocked | DB unique index `uq_leads_do_mobile` + safe RPC check (zero leakage) |
| 15 | Stage changes create permanent history | `change_lead_stage` RPC + immutable audit trigger |
| 16 | Meeting requests visible only to recipient/requester | RLS `meetings_select_scope` |
| 17 | Rescheduling/declining updates Agent view | `respondToMeeting` + notification alert |
| 18 | Target 4 and Actual 1 displays 25% | `calculateAchievementPct(1, 4) === 25` |
| 19 | Moving issued policy back decreases issued count | `change_lead_stage` clears `policy_issued_at` & `actual_annual_premium` |
| 20 | Combined filters return consistent results | `applyLeadFilters` (AND logic across all fields) |
| 21 | Month-end reporting follows IST | `dateIST.ts` (`Asia/Kolkata`) + SQL `current_ist_month()` |
| 22 | Empty dashboards never show NaN or Infinity | `calculateAchievementPct`, `safeAvg`, `formatINR` |
| 23 | PWA installs & opens in standalone mode | `manifest.json`, `sw.js`, PNG icons, `usePWAInstall.ts` |
| 24 | Offline leads sync exactly once | `client_temp_id` idempotency key + `UNIQUE` DB constraint |
| 25 | Logout warns & clears private cached data | `ConfirmDialog` in layouts + `CLEAR_PRIVATE_CACHES` SW message |
