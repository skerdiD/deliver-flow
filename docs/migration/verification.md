# Phase 1 verification

All results below are from local execution on December 26, 2026, Windows/PowerShell, Node 22.14.0 and npm 10.9.2. No production credentials/data, remote database, deployment, commit or push was used. Original Git commit: `9da3818d20eb0671e17c7bb7b9ae467d2bcb182b`; initial Git status only ` M AGENTS.md`.

## Commands and actual results

| Command / check                                       | Actual result                                                                                                                                                                                                                                                         |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Initial `npm run typecheck`                           | Passed original Next strict TypeScript before workspace changes.                                                                                                                                                                                                      |
| Initial `npm run lint`                                | Passed original lint before workspace changes.                                                                                                                                                                                                                        |
| Initial `npm run test`                                | 28 suites / 117 tests passed before workspace changes.                                                                                                                                                                                                                |
| `node scripts/migration-baseline.mjs build`           | Original Next production build passed with all example variables explicitly cleared/overridden to loopback/no-credential values. No DB connection was needed for this build.                                                                                          |
| `node scripts/migration-baseline.mjs start`           | Original build served successfully at 127.0.0.1:3210. Process stopped after capture.                                                                                                                                                                                  |
| `npm run baseline:capture`                            | Passed: 15 public/auth screenshots and 6 protected redirect checks across 1440×900, 768×1024, 390×844.                                                                                                                                                                |
| `npm install`                                         | Installed and linked all three workspaces; lockfile updated. No unneeded root product dependency upgrades. Vite/jsdom patched choices and Node-compatible Arcjet documented below.                                                                                    |
| `npm run migration:inventory`                         | Passed source-derived enumeration: 38 pages, 50 actions, 3 handler files/4 methods, 97 data functions.                                                                                                                                                                |
| `npm run typecheck`                                   | New frontend/backend/shared strict checks passed.                                                                                                                                                                                                                     |
| `npm run lint`                                        | New workspace lint checks passed.                                                                                                                                                                                                                                     |
| `npm run legacy:typecheck`                            | Original Next strict typecheck passed after workspace isolation.                                                                                                                                                                                                      |
| `npm run legacy:lint`                                 | Original lint passed after workspace additions.                                                                                                                                                                                                                       |
| `npm test`                                            | **151 tests passed**: 117 legacy, 10 frontend, 24 backend across 36 suites.                                                                                                                                                                                           |
| `npm run build`                                       | Vite frontend and bundled standalone Express builds pass. Nonfatal frontend chunk-size warning recorded.                                                                                                                                                              |
| `npm run verify:foundation`                           | Passed: independent built API startup/health, Vite preview, Chromium React mount without errors, original CSS token, same-origin proxy, logo URL and byte-identical favicon. [Evidence](evidence/foundation-smoke.json).                                              |
| `npm run dev`                                         | Concurrent Vite/tsx Express dev servers started; Chromium request through Vite `/api/health` returned 200 and no browser errors. Servers stopped after check. [Evidence](evidence/development-smoke.json).                                                            |
| `docker version` initially                            | Failed: Docker Desktop engine was stopped (missing Linux-engine pipe). No code change hid this failure.                                                                                                                                                               |
| Initial `npm run e2e:integration`                     | Failed closed at guarded local DB: `ECONNREFUSED 127.0.0.1:55422`; no test assertions ran.                                                                                                                                                                            |
| Start installed Docker Desktop, then `npm run e2e:db` | Passed: started dedicated `deliver-flow-e2e` stack, guarded local schema/security bootstrap and disposable DB marker check. Only local fixture resources used.                                                                                                        |
| `npm run e2e:integration` after local startup         | All 3 original suites / **35 tests passed**: Supabase Auth/RLS/Storage, project-assignment integrity and invitation onboarding.                                                                                                                                       |
| `npm run e2e:verify-rls`                              | Passed read-only local catalog: **18 tables, 33 policies, 12 functions**, grants and private Storage. Local role owns all tables and has BYPASSRLS; explicit service scoping remains mandatory.                                                                       |
| `npm.cmd run test:e2e -- --list`                      | All 6 original Chromium journeys discovered. The earlier PowerShell npm argument-forwarding attempt started the runner and correctly refused the occupied baseline port; no test was changed to bypass that guard.                                                    |
| `npm.cmd run test:e2e`                                | **6 passed**, zero configured local retries; fresh original production build passed as part of guarded webServer startup. Includes owner creation/invite, new/existing invited client onboarding, persistent approval, delayed-script hydration and tenant isolation. |
| `npm.cmd run baseline:capture:authenticated`          | **1 passed**: 103 authenticated PNGs, three viewports. Together with anonymous captures: **118 PNGs**. [Manifest](baseline/authenticated/capture.json).                                                                                                               |
| `npm audit --json` plus baseline lock audit           | Baseline 48 findings → current 45. Remaining findings are explicitly unremediated; see [dependency evidence](evidence/dependency-audit.json). No broad `audit fix --force`.                                                                                           |
| Prettier checks                                       | `npm run format:check` passed: all matched files use Prettier code style. Original application source and user's AGENTS.md not reformatted.                                                                                                                           |

Initial implementation errors were corrected before final checks: mixed Vite plugin types were resolved by aligning Vite with the existing Vitest major; incorrect telemetry import paths were fixed; a too-new Arcjet SDK required a newer Node patch than the installed runtime, so Node-compatible 1.5.0 was selected. An inline PowerShell RLS invocation failed quoting before execution; the corrected guarded npm script ran and passed. These are Phase 1 tool/configuration failures, separate from the passing legacy application baseline.

Authenticated fixtures were checked afterward with `npm exec -- tsx scripts/baseline/check-cleanup.mts`: **zero Auth users, clients, projects, invitations, file records and stored files remained** in the fresh dedicated stack. [Read-only evidence](evidence/fixture-cleanup.json).

## Screenshot protocol and scope

Anonymous [capture manifest](baseline/capture.json): Chromium 159.0.8154.6, light color scheme, reduced motion, full-page PNGs, external requests blocked, no persisted browser authentication. Captures cover `/`, `/login`, `/signup`, invalid-profile login message and empty-login validation at desktop 1440×900, tablet 768×1024 and mobile 390×844. Protected `/admin/dashboard` and `/client/overview` redirect to login with encoded `next` at all three sizes. Public demo credentials visible in the existing login UI are built-in example copy; no personal environment secrets were used.

Authenticated capture uses `playwright.baseline.config.ts`, original guarded webServer commands and existing E2E fixture lifecycle. Additional fixed-label owner/client fixtures, project, task, milestone, pending approval, update, payments, feedback and note are created only in the marked local database. A real UI text-file upload exercises metadata/quota/notification behavior. File objects and all created fixture accounts/workspaces are cleaned afterward. No passwords, session files, service keys or invitation tokens are written to manifests.

The capture script covers owner/dashboard/analytics/client and project forms/detail/edit, milestones, feedback, files, payments, approvals, notes, notifications and account/workspace/team settings; client overview/project/files/feedback/payments/approvals/notifications/settings and empty state; light/dark selected screens, both quick-action dialogs and mobile/tablet navigation. Dataset/resource IDs and capture timestamp live in the authenticated manifest; keep viewport, fixed amounts/labels/dates and theme consistent for later comparisons. IDs and creation-relative strings may need deterministic normalization in future pixel comparisons.

New React product pages are not migrated, so no side-by-side product parity claim is made. The foundation smoke check only verifies shared assets/tokens and mount behavior. Not every dialog variant, loading frame, conflict state or accessibility interaction has been screenshot-tested. Existing source/tests remain the source of truth for those states.

## Security and environment verification

New Supertest/RTL/Vitest coverage exercises structured errors, internal-error redaction, async failures, schema stripping/field details, CORS, preflight, Origin/header CSRF, body sizes, local rate limiting, sensitive-data-free logging, supported Supabase identity validation, expired/revoked-session rejection, secure refresh-cookie flags, trusted profile/role boundaries, Fetch credentials/JSON/FormData/204/abort/error behavior, no mutation replay, identity cache clearing, environment exposure and telemetry filtering. Auth provider responses in foundation unit tests are mocked; full new API auth endpoints remain Pending.

`shared/` imports only Zod/browser-safe types/filtering. Frontend aliases reach only browser-safe existing theme/UI/helpers; no backend/database/service-role code enters the runtime frontend dependency graph. The standalone server build bundles original schema/relations and runs without Next. Original `src/`, Drizzle and Supabase migration/policy files have no working-tree changes.

Sentry delivery and Arcjet remote decisions were not exercised with real service keys. Production requires backend configuration and an HTTPS same-origin proxy; local health deliberately runs with no credentials. New profile/resource endpoints, multipart parser and all business operations remain pending. Browser SDK auth must not create a second JavaScript-readable session alongside backend HttpOnly cookies during Phase 2.

Windows smoke can stop child processes but cannot deliver a real POSIX SIGTERM through `child.kill`; it does **not** verify graceful shutdown callbacks. The Linux CI smoke path sends SIGTERM and requires exit 0 within a bounded deadline. Remote GitHub Actions was not run locally and nothing was pushed.

## Reproduction

```sh
npm install
npx playwright install chromium
npm run typecheck
npm run lint
npm test
npm run build
npm run verify:foundation
npm run legacy:typecheck
npm run legacy:lint
npm run e2e:db
npm run e2e:integration
npm run e2e:verify-rls
npm run test:e2e
npm run baseline:capture:authenticated
```

On PowerShell, use `npm.cmd` when forwarding extra `--` arguments. Authenticated capture starts/builds the legacy app itself; do not run another baseline server on port 3210 concurrently. No personal `.env.local` is needed for these guarded checks. Preserve any pre-existing local E2E environment file if replacing its credentials for a newly started disposable stack.

For the no-DB anonymous baseline, run `npm run baseline:build`, `node scripts/migration-baseline.mjs start` in one terminal, and `npm run baseline:capture` in another. The isolated baseline's anonymous key deliberately cannot log into an account.

## Final repository and environment checks

`git diff --check` passed. Original `src/`, `drizzle/`, `supabase/` and public assets have no changes. Both Vite development and the original Next favicon routes returned 200 with byte-identical original content; the Vite build emits that same file without adding a conflicting root public file. `npm ci --dry-run --ignore-scripts --no-audit` passed lockfile/workspace consistency checking. The [change manifest](evidence/change-manifest.json) lists every Phase 1 file separately from the preserved user change.

The dedicated Supabase stack was stopped **with backup** using the pinned CLI, and the pre-existing ignored `.env.e2e.local` was restored. Docker Desktop remains running; unrelated containers were not stopped. Development/baseline processes started for this task were stopped. The [fixture cleanup evidence](evidence/fixture-cleanup.json) confirms the fresh local stack was empty of test users/projects/invitations/files before shutdown.

## Remaining verification limits

- Full product migration, exact response DTOs, new cookie endpoint lifecycle, refresh concurrency and production SEO/prerendering remain future implementation/verification work.
- Live Arcjet/Sentry, external hosting/scheduler and production configuration have not been contacted or deployed.
- Original dependency advisories remain: 28 moderate, 13 high and 4 critical across retained legacy/transitive dependencies. The Node Arcjet adapter inherits advisories also present in the old Arcjet stack; newer releases require Node ≥22.21. Review as a separate supported-runtime/security update.
- Vite warns about a >500kB chunk; later feature routing should introduce intentional code splitting. Original analytics logs Recharts initial container-size warnings; no baseline assertions were weakened to suppress them.
- Chromium was tested; Firefox/WebKit were not. Authenticated capture is baseline evidence, not a comprehensive accessibility or pixel-parity certification.
