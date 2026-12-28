# DeliverFlow

Phase 3 implements the complete React/Vite interface alongside the standalone Express backend: all 38 original page files have React Router equivalents and all 50 actions use REST adapters. The original Next.js application remains available for comparison. See
[migration progress](docs/migration/progress.md),
[architecture](docs/migration/architecture.md), and
[verification](docs/migration/verification.md).

Use Node 22 LTS (22.13 or newer) and `npm install`. Run `npm run dev` for Vite
(127.0.0.1:5173) and Express (127.0.0.1:4000), or `dev:frontend` / `dev:backend`
separately. Copy `frontend/.env.example` to `frontend/.env` and
`backend/.env.example` to `backend/.env` when configuration is needed. The
backend starts without external credentials for `/api/health`; business endpoints
require the configured PostgreSQL and Supabase services. The React frontend renders the preserved DeliverFlow interface. The [API contract](docs/migration/api-contract.md)
describes cookie authentication, inputs, responses and authorization.

`npm run build`, `typecheck`, and `lint` cover the new workspaces. `npm test`
runs both existing unit tests and foundation tests. `npm run verify:foundation`
checks built servers, Chromium startup, the proxy, CSS tokens and assets (install
Chromium with `npx playwright install chromium` first).

`npm run verify:backend` checks the 50 original actions, 97 cataloged query/helper
entries and 82 endpoints against the migration inventory. With the guarded local
stack running, `npm run e2e:backend` executes real Express/Auth/DB/Storage tests.
Shared browser-safe DTO schemas are available through `@deliverflow/shared/schemas/*`;
run `node scripts/generate-api-response-schemas.mjs` after changing their types.

Use `npm run legacy:dev` for the complete original application and
`legacy:build`, `legacy:start`, `legacy:typecheck`, `legacy:lint`, and
`legacy:test` for its preserved commands. Database, RLS, and E2E commands remain
available and retain the guarded local Supabase workflow. `npm run baseline:build`,
then `node scripts/migration-baseline.mjs start` and `npm run baseline:capture`
reproduce anonymous screenshots with local-only configuration and external
browser requests blocked. This does not require or use personal credentials.
With Docker running, `npm run e2e:db` prepares the guarded local stack,
`npm run baseline:capture:authenticated` captures the populated original screens,
and `npm run e2e:verify-rls` checks its catalog without reading production data.

`npm run verify:frontend` checks route/component/action coverage and original source hashes.
`npm run test:e2e:react` runs migrated browser journeys against built Vite/Express
using the guarded local stack. `npm run capture:react` captures original-equivalent
public/auth/owner/client screens at three viewports. Build first with `npm run build`.
See the migration architecture for public prerendering and SPA hosting rules.

**DeliverFlow** is a production-style client delivery portal for freelancers and small agencies.

It replaces scattered delivery work across email, chat, cloud storage, spreadsheets, and task tools with one organized system for managing clients, projects, tasks, milestones, updates, files, payments, feedback, and approvals.

Owners work from a private delivery dashboard, while each client gets a secure portal that only shows the projects and information assigned to them.

Built with **React 19**, **Vite**, **Express 5**, **TypeScript**, **Supabase Auth**, **Supabase Postgres**, **Supabase Storage**, **Drizzle ORM**, **Tailwind CSS**, and **shadcn/ui**.

[Live Demo](https://deliver-flow.vercel.app) | [Repository](https://github.com/skerdiD/deliver-flow)

---

## The Problem It Solves

Freelancers and small agencies often manage client delivery across several disconnected tools:

- Tasks and deadlines in one application
- Files in cloud storage
- Feedback and approvals in email or chat
- Payment records in spreadsheets
- Progress updates sent manually

This makes it difficult for the service provider to stay organized and for the client to understand what is finished, what needs attention, where the latest files are, and what remains unpaid.

DeliverFlow brings the full delivery workflow into one place:

```txt
Client -> Project -> Tasks and Milestones -> Updates and Files
       -> Feedback and Approvals -> Payment Tracking -> Final Handoff
```

---

## Product Areas

### Owner Workspace

A private workspace for managing client delivery, monitoring project health, reviewing activity, and handling work that requires attention.

### Client Portal

A project-scoped portal where clients can follow progress, access files, review payments, submit feedback, and respond to approval requests.

### Public Experience

A responsive marketing landing page, public owner signup, invitation-based client onboarding, and quick owner/client demo access.

---

## Demo Access

Live demo: [https://deliver-flow.vercel.app](https://deliver-flow.vercel.app)

The `/login` page includes two demo modes:

- **Owner demo** opens a populated delivery workspace.
- **Client demo** opens a private portal with assigned project data.

Creating an account through `/signup` creates a new workspace and makes that user its owner. Clients are added or invited by an owner rather than signing up publicly.

---

## Preview

### Owner Dashboard

<img src="./public/screenshots/owner-dashboard-light.png" alt="DeliverFlow owner dashboard in light mode" width="100%" />

### Owner Project Health

<img src="./public/screenshots/owner-project-health-dark.png" alt="DeliverFlow owner project health dashboard in dark mode" width="100%" />

### Owner Projects

<img src="./public/screenshots/owner-projects-light.png" alt="DeliverFlow owner projects view in light mode" width="100%" />

### Owner Milestones

<img src="./public/screenshots/owner-milestones-dark.png" alt="DeliverFlow owner milestones view in dark mode" width="100%" />

### Owner Analytics

<img src="./public/screenshots/owner-analytics-dark.png" alt="DeliverFlow owner analytics view in dark mode" width="100%" />

### Client Overview

<img src="./public/screenshots/client-overview-dark.png" alt="DeliverFlow client overview in dark mode" width="100%" />

### Client Project Details

<img src="./public/screenshots/client-project-detail-dark.png" alt="DeliverFlow client project details in dark mode" width="100%" />

### Client Feedback

<img src="./public/screenshots/client-feedback-light.png" alt="DeliverFlow client feedback view in light mode" width="100%" />

---

## Core Features

### Owner Dashboard and Analytics

- Workspace-scoped delivery dashboard
- Active project and deadline tracking
- Pending approvals and recent feedback
- Attention queue for items requiring action
- Open and overdue payment visibility
- Currency-aware payment totals
- Workspace-scoped analytics for delivery and payment performance
- Responsive SaaS-style navigation and layouts

### Clients, Projects, and Tasks

- Create and manage clients
- Store contact details and internal notes
- Create, edit, and archive projects
- Assign projects to specific clients
- Track status, progress, deadlines, and delivery ownership
- Create and manage project tasks
- Organize project notes and delivery context
- Track milestones and completion state
- Publish project updates for clients
- Maintain project activity and delivery history

### Files and Deliverables

- Upload files to Supabase Storage
- Private project file storage
- Permission-checked signed downloads
- Client access restricted to assigned projects
- File metadata including name, type, size, and upload date
- Server-side file-size, extension, MIME, and signature validation
- Cleanup recovery jobs for failed storage deletion

### Payments

- Create manual payment records
- Track unpaid, partial, paid, and overdue states
- Add due dates and payment notes
- Mark payments as completed when handled externally
- Show payment information to the assigned client
- Aggregate totals by currency to avoid mixing monetary values
- Automated due and overdue payment reminders

### Feedback and Approvals

- Clients can submit project feedback
- Owners can review and resolve feedback
- Owners can create approval requests
- Approvals can be connected to projects and milestones
- Clients can approve work or request changes
- Server-side checks protect approval responses from unauthorized access

### In-App Notifications

- Notification bell in both owner and client layouts
- Dedicated notification center for each role
- Unread badge and recent-notification dropdown
- Relative timestamps and read-state controls
- Notifications for project updates, files, feedback, approvals, and payments
- Recipient and workspace-scoped notification queries
- Idempotent payment reminder generation
- Protected internal reminder route with Vercel Cron support

### Settings and Account Management

- Owner workspace settings
- Client portal settings
- Basic client account details
- Role-aware settings routes
- Server-side protection for private settings pages

### Authentication and Invitations

- Supabase email/password authentication
- Owner and client roles
- Protected owner and client route groups
- Role-based redirects after login
- Server-side role checks in protected layouts
- Invitation-based client onboarding
- Public signup creates an isolated owner workspace

---

## Security Model

DeliverFlow applies authorization at the route, server, database, and storage layers instead of relying on hidden frontend controls.

### Access Control

- Middleware protects private route groups
- Protected layouts verify authentication and role on the server
- Server Actions and Route Handlers repeat authorization checks
- Client access is checked against project assignments
- Workspace-scoped queries prevent cross-workspace data access
- Supabase Row Level Security adds database-level isolation
- Notifications are limited to the authenticated recipient and workspace

### File Security

- Files are stored in a private Supabase bucket
- Signed download URLs are generated only after authorization
- Signed URLs expire after a short period (`120` seconds by default)
- Upload size is limited (`25 MB` by default)
- MIME type, extension, and file signature are validated server-side
- Dangerous executable, script, HTML, and installer types are blocked
- Storage keys use randomized UUID-based paths
- Original filenames are stored as metadata rather than object keys
- Workspace storage quota defaults to `1 GB`
- File-type allowlisting and dangerous double-extension blocking
- SHA-256 checksums retained for file integrity and auditing

### Application Protection

- Zod validates forms, mutations, and API input
- Arcjet provides application protection and rate-limiting support
- Sentry provides production monitoring and error reporting
- Sensitive service-role keys and database URLs remain server-only
- Unit and integration tests cover critical workflows

Detailed security documentation is available in [`docs/security.md`](./docs/security.md).

---

## Architecture

```txt
Browser
  |-- Public landing page, authentication, owner workspace, client portal
  |-- React, Tailwind CSS, shadcn/ui, TanStack Table, Recharts

Next.js Application Layer
  |-- App Router, Server Components, Server Actions, Route Handlers
  |-- Zod validation, role checks, project-assignment checks
  |-- Arcjet protection and Sentry monitoring

Supabase Platform
  |-- Authentication
  |-- PostgreSQL with Row Level Security
  |-- Private Storage with signed URLs and storage policies

Data Layer
  |-- Drizzle ORM and typed schema
  |-- Workspaces, profiles, clients, projects, assignments, and tasks
  |-- Notes, milestones, updates, files, payments, and notifications
  |-- Feedback, approvals, activity records, and cleanup jobs
```

---

## Tech Stack

| Area                       | Technologies                                                             |
| -------------------------- | ------------------------------------------------------------------------ |
| Frontend                   | Next.js App Router, React, TypeScript, Tailwind CSS, shadcn/ui, Radix UI |
| Forms and UI               | React Hook Form, Zod, TanStack Table, Recharts, Lucide React             |
| Backend                    | Next.js Server Actions and Route Handlers                                |
| Data                       | Supabase Postgres, Drizzle ORM                                           |
| Authentication and Storage | Supabase Auth, Supabase Storage                                          |
| Security and Monitoring    | Supabase RLS, Arcjet, Sentry                                             |
| Testing and Delivery       | Vitest, ESLint, Prettier, GitHub Actions, Vercel                         |

---

## Getting Started

### 1. Clone and Install

```bash
git clone https://github.com/skerdiD/deliver-flow.git
cd deliver-flow
npm install
```

### 2. Configure Environment Variables

Copy the example environment file and provide your Supabase, database, security, monitoring, demo, and test credentials:

```bash
cp .env.example .env.local
```

Never expose `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `DIRECT_URL`, cron secrets, or `SENTRY_AUTH_TOKEN` to the browser.

### 3. Prepare the Database

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
```

Apply the Supabase RLS and storage policies from `supabase/migrations/` when setting up a new Supabase project.

The application schema is owned by Drizzle. The Supabase SQL files are the
Auth/RLS/Storage layer and must be applied after the matching Drizzle schema.
For a fresh disposable local Supabase stack, the repository provides a guarded
bootstrap that preserves Supabase's own `auth` schema:

```bash
supabase start
# Export API_URL, ANON_KEY, SERVICE_ROLE_KEY, and DB_URL from `supabase status -o env`.
npm run db:bootstrap:supabase
npm run db:seed
```

### 4. Start the Original Application

```bash
npm run legacy:dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Quality Checks

```bash
npm run lint
npm run typecheck
npm run legacy:lint
npm run legacy:typecheck
npm run test
npm run test:integration
npm run security:verify-rls
npm run build
npm run legacy:build
```

`test:integration` expects a disposable Supabase stack and deliberately fails
when its local credentials are absent. The normal unit suite does not require
external services.

`security:verify-rls` is read-only. It uses `DIRECT_URL` or `DATABASE_URL` to
check the deployed PostgreSQL catalogs, policy inventory, grants, security
helpers, and private `project-files` bucket, and exits non-zero on drift.

The GitHub Actions workflow starts local Supabase, applies the current schema
and security baseline, seeds deterministic users, and runs the full set of
quality and security checks without production secrets.

Playwright browser-test setup, isolation guarantees, supported journeys, and
debugging commands are documented in [docs/e2e-testing.md](./docs/e2e-testing.md).

## Author

Built by **Skerdi**.

GitHub: [@skerdiD](https://github.com/skerdiD)
