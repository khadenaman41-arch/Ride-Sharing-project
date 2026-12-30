# SafarSaathi — Your Journey. Shared.

Peer-to-peer intercity **Bike & Car Ride Sharing Platform** built for India (e.g., Indore–Bhopal, Indore–Ujjain, Bhopal–Betul, Indore–Dewas).

- **Repository:** https://github.com/khadenaman41-arch/Ride-Sharing-project.git
- **Stack:** React + Vite + TypeScript + Tailwind CSS (`frontend/`) & Supabase PostgreSQL + Auth + Storage + Realtime + Edge Functions (`supabase/`)

---

## Project Structure

```text
Ride_Sharing_project/
├── docs/              # Shared API contract & architecture documentation
├── supabase/          # PostgreSQL migrations, RLS, RPCs, Edge Functions & tests
└── frontend/          # React + Vite + TypeScript SPA (created in frontend phase)
```

---

## Backend Setup (Supabase)

### 1. Prerequisites
- [Supabase CLI](https://supabase.com/docs/guides/cli) (`npx supabase` or global install)
- Docker Desktop (for local Supabase stack) OR a hosted Supabase Cloud project
- Node.js 18+

### 2. Environment Configuration
Copy `.env.example` to `.env` (for local Edge Function secrets) and never commit `.env`:

```bash
cp .env.example .env
```

### 3. Apply Database Migrations & Seed Data

**Option A — Local Supabase (Docker):**
```bash
npx supabase start
npx supabase db reset
```

**Option B — Hosted Supabase Project:**
```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```
Optionally run `supabase/seed.sql` via the Supabase SQL Editor for development sample routes and cities (do not run dev seed data in production).

### 4. Deploy Edge Functions
```bash
npx supabase functions deploy send-notification
npx supabase functions deploy verify-phone-otp
npx supabase functions deploy sos-alert
npx supabase functions deploy admin-moderation
```

Set Edge Function secrets on hosted Supabase:
```bash
npx supabase secrets set RESEND_API_KEY=... FCM_SERVER_KEY=... APP_BASE_URL=https://your-domain.com
```

### 5. Create First Admin User
1. Sign up a regular user account via Supabase Auth.
2. Run the following SQL in the Supabase SQL Editor (service role):
```sql
INSERT INTO public.admin_roles (user_id, role)
SELECT id, 'super_admin' FROM auth.users WHERE email = 'admin@yourdomain.com'
ON CONFLICT (user_id) DO UPDATE SET role = 'super_admin';
```

---

## Frontend Setup (`frontend/`)

1. Navigate to `frontend/` and install dependencies:
```bash
cd frontend
npm install
```
2. Copy `frontend/.env.example` to `frontend/.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Start the Vite dev server or build for production:
```bash
npm run dev
npm run build
```

---

## Team Git Workflow (Backend & Frontend Collaboration)
1. Pull latest `main` before creating your feature branch (`git pull origin main`).
2. Keep backend work inside `supabase/` and frontend work inside `frontend/`.
3. Reference `docs/api-contract.md` for all RPC signatures, table projections, and Edge Function payloads.
4. Open a Pull Request on GitHub to merge changes into `main`.
