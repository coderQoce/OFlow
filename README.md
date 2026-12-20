# OFlow

OFlow is a multi-tenant business management and analytics workspace for growing teams. It brings organization access, client/project management, USD transaction tracking, invoices, budgets, payroll, recurring transactions, analytics, notifications, and an audit-friendly activity feed into one responsive dashboard.

## Features

- Organization signup, authentication, member invitations, roles, and PostgreSQL RLS
- Income and expense registers with server-side filters, sorting, pagination, CSV export, and soft deletion
- Client and project management with project assignments, profit reporting, and linked public GitHub activity
- Itemized USD invoices, printable PDF, secure expiring invoice links, Resend email history, payment recording, and overdue reminders
- Payroll, budget-versus-actual reporting, and scheduled recurring transactions
- Database-aggregated finance charts, notifications, and workspace audit history
- Responsive dashboard with loading, empty, and error states

## Stack and structure

- **Frontend:** Next.js App Router, React, TypeScript, Tailwind CSS, Recharts, Framer Motion, lucide-react
- **Backend:** Supabase Auth, PostgreSQL, RLS, SQL migrations and RPCs
- **Validation:** Zod Server Actions; money is parsed and stored as integer USD cents
- **Email/PDF:** Resend REST API and `pdf-lib`
- **Deployment:** Vercel

```text
frontend/                 Next.js application and browser/server code
backend/
  scripts/                Migration bundle, connection check, and demo seed
  supabase/
    migrations/           Ordered PostgreSQL schema and RLS migrations
    tests/                SQL tenant/RBAC test scripts
    setup.sql             Generated combined migration file for SQL Editor
src/features/             Feature modules inside frontend/src
```

Server Components are the default. Client Components are limited to interactive forms, charts, navigation, and notifications. Mutations use Server Actions and Zod. Browser and server Supabase clients use the public anon key; the service-role client is isolated in a `server-only` module. Service-role credentials are never sent to client code.

## Requirements and local setup

- Node.js 22.13+ (or 24+)
- npm
- Supabase project

1. Install from the repository root:

   ```bash
   npm ci
   ```

2. Copy the root `.env.example` to `frontend/.env.local` and set your Supabase URL, anon key, service-role key, and site URL. Keep that file private and untracked.

3. Apply the database schema. With the Supabase CLI:

   ```bash
   supabase link --project-ref YOUR_PROJECT_REF
   supabase db push
   ```

   Without the CLI, generate [backend/supabase/setup.sql](./backend/supabase/setup.sql) and paste the complete file into the Supabase SQL Editor:

   ```bash
   npm run db:bundle
   ```

   Apply either the CLI migrations or the combined SQL bundle once, not both.

4. Configure Supabase Auth:

   - Site URL: `http://localhost:3000`
   - Redirect URL: `http://localhost:3000/auth/confirm`
   - Enable email confirmation if you want verified signups.
   - Ensure recovery and invitation templates route through the app’s auth confirmation endpoint.

5. Check the Supabase connection and start the frontend:

   ```bash
   npm run db:check
   npm run dev
   ```

6. To seed a development/test project with one account per role and sample business/finance activity, set `ALLOW_DEMO_SEED=true` and a private `DEMO_SEED_PASSWORD` of at least 12 characters in `frontend/.env.local`, then run:

   ```bash
   npm run db:seed
   ```

   Seeding resets the deterministic demo account passwords. Never enable it in production.

## Environment variables

| Variable | Required | Scope | Description |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Browser + server | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Browser + server | Public anon/publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes for cron, secure invoice links, invites, and seed | Server only | Service-role key; never expose to a client |
| `NEXT_PUBLIC_SITE_URL` | Yes for email links | Browser + server | Canonical app origin |
| `RESEND_API_KEY` | For invoice email and reminders | Server only | Resend API key |
| `EMAIL_FROM` | For invoice email and reminders | Server only | Verified sender address; Resend’s test sender can be used during development |
| `CRON_SECRET` | For scheduled jobs | Server only | Long random secret sent as `Authorization: Bearer <secret>` |
| `ALLOW_DEMO_SEED` | No | Server only | Must be `true` to enable demo-user seeding |
| `DEMO_SEED_PASSWORD` | Only for seeding | Server only | Shared password assigned to local demo-role accounts |

Invoice email sending reports a clear configuration/provider error when Resend is unavailable. Before production sending, verify the sender/domain in Resend and set the secret environment variables in the Vercel project.

## Demo accounts

After running the seed script, these accounts share the password stored in `DEMO_SEED_PASSWORD`:

| Role | Email |
| --- | --- |
| Super admin | `demo.super_admin@oflow.test` |
| Admin | `demo.admin@oflow.test` |
| Staff | `demo.staff@oflow.test` |
| User | `demo.user@oflow.test` |

The seed also creates sample clients, projects, transactions, invoices, budgets, payroll entries, and a recurring rule.

## Database security and tests

Every finance table is organization-scoped and protected by RLS. Finance managers are `super_admin` and `admin`; staff can read assigned projects; regular users have no finance access other than their own payroll records; payroll management is super-admin only. Completed transactions cannot be hard-deleted and require an auditable reason for edits or soft deletion.

The SQL tests are under `backend/supabase/tests/`. Replace their placeholder auth-user UUIDs with test users from the target Supabase project, apply the migrations, and run the test scripts using the Supabase SQL Editor or `psql`. They create fixtures inside a transaction and roll them back. Live RLS assertions require a configured Supabase project.

## Commands

```bash
npm run dev
npm run lint
npm test
npm run build
npm run db:check
npm run db:bundle
npm run db:seed
```

## Vercel deployment

1. Import the Git repository into Vercel and set the project **Root Directory** to `frontend`.
2. Configure all production variables listed above. Set `NEXT_PUBLIC_SITE_URL` to the canonical production origin. Do not enable demo seeding in production.
3. Apply the production Supabase migrations and run the SQL RLS tests with dedicated test users.
4. Confirm the Vercel Cron is enabled for `/api/cron/finance` with the daily schedule in `frontend/vercel.json`. Vercel sends the configured `CRON_SECRET` as a bearer token; do not make the route public.
5. Update Supabase Auth Site URL and redirect URLs to the production domain, including `/auth/confirm`.

The project’s Vercel configuration expects the frontend root directory. No separate output directory is required.

## Screenshots

_Add dashboard, finance analytics, and invoice workflow screenshots here._

## Portfolio case study

Built OFlow, a multi-tenant business management and finance SaaS with Next.js, TypeScript, and Supabase. It combines database-enforced tenant isolation and role-based permissions with USD-cent accounting, invoice workflows, operational analytics, scheduled jobs, and a responsive dashboard. Server Actions validate every user input, finance aggregates remain in PostgreSQL, and auditable workflows cover completed transactions, invoice email, payment, and recurring entries.
