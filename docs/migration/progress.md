# Migration progress

Phase 4 integration and parity verification is underway. All 38 baseline page files, 126 reused components, 50 action adapters, 97 query/helper entries and 82 REST endpoints remain implemented. Boundary regressions are corrected directly; the gap register and current evidence are linked below. Earlier sections are historical phase records.

## Baseline and phase boundary

Phase 1: audit, design, workspaces and independently runnable foundations. Baseline commit: `9da3818d20eb0671e17c7bb7b9ae467d2bcb182b`; branch: `refactor/react-express-migration`; date: December 26, 2026. Initial working tree had only the user's modified `AGENTS.md`; that change is preserved. There were no prior migration records. No commits, pushes or deployments were performed.

The product remains in Next.js. React product-page migration and business REST implementation are later phases. No original source, migration, policy, test or asset was deleted. The new frontend has an empty root mount point, existing theme/styles/toaster and the retained error screen; it does not present a substitute product design. Only `/api/health` is mounted in Express.

## Audit totals

| Discovered category           | Count / definition                                                                                    |
| ----------------------------- | ----------------------------------------------------------------------------------------------------- |
| Pages                         | 38 original `page.tsx` files, including compatibility redirects                                       |
| Server Actions                | 50 exported async actions                                                                             |
| Route Handlers                | 3 files, 4 HTTP method exports (two file downloads and GET/POST payment cron)                         |
| Server entry points           | 54 action/HTTP-method entry points before consolidation into REST                                     |
| Data/query operations         | 97 named data functions, including internal query, auth and seed helpers; source predicates cataloged |
| Product workflows             | 34 explicitly tracked workflows in workflow-inventory.md                                              |
| Source files                  | 287 original files under `src/`, including tests/styles/favicon                                       |
| Existing unit coverage        | 28 suites, 117 passing tests                                                                          |
| Existing integration coverage | 3 suites, 35 passing tests                                                                            |
| Existing browser journeys     | 6 Chromium tests                                                                                      |
| Database                      | 18 public application tables, 14 Drizzle SQL migrations, 8 Supabase SQL migrations                    |

Every original page, action, query, component file, test suite, SQL declaration, integration and workflow has a target and migration/verification status in [inventory.md](inventory.md), [source-catalog.json](source-catalog.json) and [workflow-inventory.md](workflow-inventory.md). Product migration/parity remains Pending. Audit completeness means source coverage, not a claim that every possible runtime state has been reproduced.

## Foundation implementation

| Area                                                      | Migration status | Verification status and evidence                                                                                                                                                     |
| --------------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| npm workspaces and root commands                          | Implemented      | Verified: install, combined dev startup, per-workspace checks, production builds                                                                                                     |
| React 19, Vite, strict TS, React Router                   | Implemented      | Verified: frontend typecheck/build; Chromium mount without errors; empty root explicitly scoped to Phase 1                                                                           |
| TanStack Query and typed Fetch client                     | Implemented      | Verified: credentials, headers, JSON/FormData/204, errors, abort, session-expiration/no-replay and cache-isolation tests                                                             |
| Original styles, assets, theme and toaster                | Implemented      | Verified foundation wiring: source CSS imported, runtime token, logo and byte-identical favicon checked; full product visual parity Pending                                          |
| Public environment validation                             | Implemented      | Verified: allowlisted public configuration and invalid URL tests; no server secrets exported                                                                                         |
| React/Node Sentry initialization/privacy                  | Implemented      | Verified scrubber unit test; live monitoring delivery Pending                                                                                                                        |
| Express 5 app/server, route/controller/service boundary   | Implemented      | Verified builds, HTTP health and no external dependency required for local liveness                                                                                                  |
| Typed errors, request IDs, validation, not-found, logging | Implemented      | Verified: Supertest error/redaction/async failure/validation and logger tests                                                                                                        |
| Helmet/CORS/CSRF/body limits/local rate limiting          | Implemented      | Verified: allowed/rejected origins, preflight, required CSRF signals, JSON 400/413 and limiter 429                                                                                   |
| Supabase session/profile/role middleware                  | Implemented      | Verified unit boundaries: real `getUser` adapter mocked, refreshed cookie flags, revoked-session rejection, trusted role/identity checks; new endpoint lifecycle integration Pending |
| Drizzle connection factory/canonical schema reuse         | Implemented      | Verified: strict TS, independent bundled server startup; existing integration/RLS suites validate preserved database definitions; migrated business services Pending                 |
| Node Arcjet rules                                         | Implemented      | Live protection Pending: no test Arcjet key used; local limiter tests pass; production requires key                                                                                  |
| Graceful shutdown                                         | Implemented      | Pending POSIX runtime verification locally: Windows cannot exercise real SIGTERM through child.kill; CI smoke checks it on Linux                                                     |
| CI and preserved legacy commands                          | Implemented      | Locally executed equivalent checks; remote GitHub Actions Pending (no push authorized)                                                                                               |
| REST contract and architecture decisions                  | Implemented      | Source-audited design; all business endpoint implementations Pending                                                                                                                 |
| Baseline public/auth screenshots and protected redirects  | Implemented      | Verified: 15 PNGs and 6 redirect checks, three viewports; capture manifest in baseline/capture.json                                                                                  |
| Authenticated screenshots                                 | Implemented      | Verified: 103 authenticated PNGs across three viewports; fixture capture passed, cleanup read-only check passed. Total baseline: 118 PNGs.                                           |

## Files and tooling changed

- Added `frontend/`, `backend/`, `shared/` with package manifests, strict TypeScript, environment examples, workspace lint/test/build configuration and executable foundations.
- Added the five required migration documents plus detailed workflow/source catalogs, evidence manifests and baseline image artifacts.
- Added isolated baseline build/capture and foundation smoke scripts, source inventory generator, operation mapping, and authenticated capture configuration.
- Updated root `package.json`/lockfile, TypeScript/Vitest/ESLint boundaries, workspace lint helper, `.gitignore`, README and GitHub Actions. Legacy source at `src/` remains unchanged.
- Updated only command selection in `scripts/e2e.mts` for preserved `legacy:build`/`legacy:start`, and added a guarded read-only `e2e:verify-rls` command. Existing database/E2E safety checks and tests remain intact.
- Vite serves/emits the original favicon without changing the legacy public directory; existing assets remain unchanged.

## Existing problems and limitations

The original unit/type/lint/build checks passed. Docker was initially stopped and integration failed with `ECONNREFUSED 127.0.0.1:55422`; starting the installed Docker Desktop and the guarded disposable stack resolved that environment issue. All 35 existing integration tests and the RLS catalog check then passed. RLS verification found the local DB role owns 18/18 tables and bypasses RLS, reinforcing the existing requirement for explicit service authorization.

Existing dependency audit reported 48 findings (28 moderate, 15 high, 5 critical). The foundation dependency set reports 45 (28 moderate, 13 high, 4 critical), with patched Vite/jsdom selected and the compatible Node Arcjet adapter sharing inherited Arcjet advisories. Remaining legacy/transitive findings need a separately reviewed security update; no broad audit fix or legacy application upgrade was applied. See evidence/dependency-audit.json.

Final unit coverage: 151 passing tests (117 legacy, 10 frontend, 24 backend), plus 35 integration tests, six original browser journeys, and one authenticated capture scenario.

New Vite build has a nonfatal bundle-size warning; route-level code splitting belongs with feature-page migration. Original analytics emit Recharts server-container size warnings during authenticated capture. Live Arcjet/Sentry behavior, production deployment configuration, full new auth endpoints and product visual parity are unverified. Exact verification commands and final capture results are in [verification.md](verification.md).

Final build, typecheck, lint, formatting, unit/integration/browser and source-preservation checks passed. The dependency audit still reports the documented findings. The [complete change manifest](evidence/change-manifest.json) records 9 modified files and 197 created files (including 118 PNGs), with the user's existing AGENTS.md change identified separately. The dedicated local stack was stopped with a backup and the original ignored E2E environment file restored. Live integrations/remote CI/POSIX shutdown limitations remain as documented.

## Phase 2 handoff

1. Implement backend cookie session/login/signup/logout/demo and invitation endpoints from the contract; preserve owner/client/missing-account redirects and no open redirect. Verify refresh concurrency, revocation/expiry, identity cache clearing and old-cookie transition against real local Auth.
2. Port the 50 actions and server query services into conventional Express routes/controllers/services with original authorization predicates, transaction boundaries, messages, notifications, audit events and demo restrictions. Keep Drizzle schema, history and RLS unchanged.
3. Implement bounded multipart uploads and retained file-download URLs; preserve signature/MIME/extension limits, quota accounting, compensation, visibility, signed URL expiry and client views.
4. Port the payment notification cron with its secret and dedupe behavior. Do not invent a file-cleanup worker or email integration absent from baseline.
5. Add endpoint contract and cross-workspace/client/integration tests while retaining all original assertions. Validate exact DTOs and dashboard icon-key serialization before frontend consumers switch.
6. Continue inventory/status updates; later page migration must reuse existing components, preserve URLs/query behavior, add prerendered public SEO before cutover, and compare against captured desktop/tablet/mobile baselines. Remove Next only in the final verified cleanup phase.

## Phase 2 ? complete Express backend (December 28, 2026)

Implemented all 50 baseline actions and the required server data operations across **82 endpoints**: 35 GET, 29 POST, 9 PATCH, 1 PUT and 8 DELETE. [backend-coverage.json](backend-coverage.json) contains every method/path/controller and the full action/query mapping. Modules cover Auth/session/signup/demo/logout, invitations, workspace/profile/team reads, clients, projects/assignment/progress, tasks, milestones, updates, files, payments, feedback, approvals, personal notes, notifications, view/activity auditing, dashboards/analytics and the payment cron. No required product business operation depends on Next. Original source remains available for comparison; React product migration was not started.

Named Express controllers handle HTTP and validated inputs; services preserve existing scoped Drizzle queries, DTO mapping, messages, lifecycle predicates, status translations, timestamps, transactions, activity, notifications and demo restrictions. Shared browser-safe schemas/types include 22 exact response DTO validators, auth DTOs, form validation and file policy. A repeatable schema generator checks concrete types and refuses unknown/circular shapes. No React/Next runtime imports remain in backend or shared code.

Sessions use the Phase 1 same-origin HttpOnly cookie architecture. Real local tests cover password login, trusted profile/role resolution, inactive-client denial, owner signup, demo identities, logout, expired-session refresh, concurrent refresh and invitation completion. Old cookie names are rewritten with HttpOnly/security flags. Services receive database/session/config through a Node AsyncLocalStorage request scope; memoization is per-request and cleared after identity changes, never global. This replaces React cache without passing Express objects into services.

Storage uses Busboy with one bounded file, bounded fields/parts/headers/total request bytes, the original extension/MIME/signature validator, randomized managed paths, checksums, private storage, 120-second signed downloads, quota reservations/deltas, rollback and persistent cleanup compensation. Conditional file transitions prevent concurrent replacement/deletion from releasing quota twice; project deletion locks the existing project. Notification failures after a committed replacement no longer remove its active object. Missing storage credentials fail before reserving quota.

Source/contract discrepancies resolved at the new REST boundary: accepted legacy non-UUID route strings return safe 404s; duplicate client email returns 409; invitation errors are allowlisted instead of exposing raw DB errors; conflicting approval requests serialize on the project row; signed-in invite updates are conditional on client role/email, block cross-workspace linked clients, lock pending invitations and roll back partial acceptance. These strengthen the documented boundaries without changing product design, schema or migrations. Historical paid revenue on soft-deleted projects remains as in baseline analytics; project payment-summary replacement remains a separate operation as in the actual source.

Local checks: 195 unit tests (117 legacy, 10 frontend, 68 backend); 42 real REST integration tests; 35 original DB/Auth/RLS/Storage integration tests. Typecheck, lint and standalone production build passed. RLS catalog passed: 18 tables, 33 policies, 12 functions; the local Drizzle role bypasses RLS, so service authorization remains mandatory. See verification.md for final command results, browser/startup checks and limits.

No commits, pushes, deployments, production database access or schema changes. Phase 3: consume these APIs through feature adapters/TanStack Query, wire identity cache invalidation and role/query redirects, reuse existing React components, preserve metadata/prerendering, and compare against the retained screenshots. Live Arcjet/Sentry delivery, production cookie/proxy/scheduler configuration and remote CI remain external verification gaps. Invitation email and a scheduled file-cleanup worker were absent in baseline and were not invented.

## Phase 3 ? complete React frontend (December 28, 2026)

All 38 original page files now have equivalents: 32 rendered views and six compatibility redirects. The original Next source is retained unchanged at baseline 9da3818d20eb0671e17c7bb7b9ae467d2bcb182b. No commit, push, deployment, production database mutation or schema change was performed.

The frontend reuses all **126** original feature, layout, shared and UI components. JSX class attributes match the originals by TypeScript AST comparison; global CSS/design tokens, system font stack, icons, Tailwind v4, assets, responsive layouts, theme, dialogs, forms, tables and charts are retained. The original SVG uses a dimensioned native image with eager/high-priority loading. Dashboard icon keys map to the exact original Lucide components. Original loading components and root error copy are preserved.

React Router owns nested owner/client layouts, dynamic IDs, deep links, active links, projectId/range query semantics, canonical fallback redirects, role redirects, 404s and back/forward scroll restoration for both the window and the dashboard's inner scrolling main. Route modules are lazy loaded. The full route/target list is in [frontend-coverage.json](frontend-coverage.json); no representative-only replacement screens remain.

Feature APIs use the centralized Fetch client and shared runtime response schemas. TanStack Query caches reads, deduplicates requests, tracks component mutations, refreshes notification page/bell state and invalidates private aggregates after mutations, including partial-success didMutate results. Query observers associate cancellable loaders with shared requests; abandoning one consumer does not abort another consumer's read. Search/filter/sort/pagination remain in their original components.

Authentication uses Phase 2 backend-owned HttpOnly cookies exclusively. Login, confirmed owner registration, both demo buttons, new/existing invitation onboarding, role redirects, restoration, refresh and logout are implemented. Pending-invite clients can authenticate and open their invitation before membership exists; acceptance remains backend-authorized. Session data is force-refreshed after identity-changing operations. Private cache data is cleared on identity changes/logout; other tabs clear and hide old content while revalidating their session. The original application has no password-reset, OAuth or email-confirmation callback screens to invent.

Public /, /login and /signup HTML is prerendered from the same components, including original titles/descriptions. Public auth inputs remain disabled until React attaches handlers, preventing pre-initialization input loss. Private pages use an empty noindex app shell and fetch authenticated data at runtime. Hosting must use the documented public-file and SPA fallback rules; no production hosting configuration has been deployed.

Implementation and baseline coverage checks pass. Verification includes all original 117 unit tests, 68 backend unit tests, frontend boundary tests, 42 REST integration tests and 35 existing DB/Auth/Storage integration tests. Migrated Chromium journeys cover registration, demos, owner/client workflows, tenant isolation, notification cache updates, private downloads, cookie lifecycle, multi-tab logout, no-script public content and delayed script readiness. Final counts/evidence are maintained in [verification.md](verification.md).

Screenshot evidence covers all original 103 authenticated baseline captures at desktop/tablet/mobile, plus public/auth captures. All authenticated dimensions match. Raw pixel comparison preserves dates and fixture IDs: the old empty-state desktop/mobile captures contain loading skeletons, and workspace IDs/slugs and creation dates differ. These limitations are recorded; universal pixel or interaction parity is not claimed.

Phase 4 should perform deterministic paired captures with the same fixture IDs/time, broaden interaction/error/loading/keyboard verification, compare all state variants and run additional browser engines. Live Arcjet/Sentry, production HTTPS/cookie/proxy topology, scheduler provisioning, remote CI and POSIX shutdown remain external verification gaps. Phase 5 retains responsibility for removal of Next files/dependencies only after comparison is accepted.

## Phase 4 - integration, security and parity (December 29, 2026)

The branch remains `refactor/react-express-migration`, with original baseline `9da3818d20eb0671e17c7bb7b9ae467d2bcb182b`. The working tree was clean at phase start. No original application source, schema, migration, policy, asset or test was removed or changed. No commit, push, deployment or production service mutation was performed.

[gaps.md](gaps.md) records corrections for dashboard scroll preservation, redundant mutation refreshes, interrupted response bodies, original validation copy, layout cancellation and safe Express path errors. A fresh Git-tree audit also accounts for all Drizzle snapshot/journal JSON files omitted from the generated catalog. Original whole-dollar display formatting and dormant task components were checked against source before writing assertions.

Verification uses guarded loopback Supabase resources and real Auth/PostgreSQL/Storage. The expanded browser journeys check UI outcomes and stored data; ordinary successful journeys do not substitute mock APIs. Cross-browser and paired original/React evidence is recorded in [verification.md](verification.md). CI now includes three browser engines, independent development startup, source/secret auditing and paired captures.

Final Next removal remains a Phase 5 decision. Live providers, deployment topology and the pre-existing original delayed-hydration failure remain explicitly scoped verification limitations.

Phase 4 additionally corrected the build-time public-environment allowlist and restored original 404 rendering/status. The paired original/React comparison now covers 194 image pairs at desktop, tablet and mobile, with identical dimensions and zero pixels exceeding the retained RGB threshold. These are scoped passing comparisons; Next prefetch/streaming prevented a stable additional loading-only capture without changing the baseline. Existing loading components remain reused and loading/error behavior has separate component/browser coverage.

Local Phase 4 implementation and available checks are complete. Final evidence records 213 unit/component tests, 47 REST tests, 35 original integration tests, RLS checks, 54 distinct supported engine/journey combinations across suites/reruns, 194 paired visual comparisons, builds and development/production startup. The inherited original Next browser failure, native Windows WebKit limitation and unverified transient/external cases are retained in verification.md. Phase 5 must retain these qualifications when deciding removal; no complete production parity claim is made.
