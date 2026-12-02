# End-to-end testing

Playwright tests the real Next.js production build, Supabase Auth, PostgreSQL,
server actions, and UI in Chromium. Core application behavior is not mocked.
The existing Vitest configurations and tests are unchanged.

## Local setup

Use Node 22 or newer, npm, and a running Docker engine. Run from the repository
root (use `npm.cmd` / `npx.cmd` on Windows if PowerShell blocks npm scripts):

```sh
npm ci
npx playwright install --with-deps chromium
npm run e2e:db
npm run test:e2e
```

`e2e:db` invokes the pinned Supabase CLI through npm, starts the
`deliver-flow-e2e` stack defined in `e2e/supabase/config.toml`, exports its local
credentials to ignored `.env.e2e.local`, and applies the existing Drizzle history
and current RLS policies through `db:bootstrap:supabase`. No demo seed is needed.
An already prepared E2E database can be reused; an existing database without the
E2E marker is refused. A partially failed bootstrap requires stopping the E2E
stack and preparing a fresh one.

The app uses `http://127.0.0.1:3210`, Supabase uses port `55421`, and PostgreSQL
uses port `55422`; local analytics uses port `55427`. These are separate from
the normal development ports. The runner always owns its app server and refuses
to reuse an existing server.
Stop development/build processes in this checkout before testing: the fresh
production build uses the standard `.next` output directory.

For external secret injection in CI, the only accepted credential variables are:

```dotenv
E2E_SUPABASE_URL=http://127.0.0.1:55421
E2E_DATABASE_URL=postgresql://postgres:<local-password>@127.0.0.1:55422/postgres
E2E_SUPABASE_ANON_KEY=<local-anon-key>
E2E_SUPABASE_SERVICE_ROLE_KEY=<local-service-role-key>
```

Process variables override `.env.e2e.local`. Application database/Auth credentials
are never used as fallbacks. Remote hosts, development database ports, other
database names, and database query-string overrides are rejected before opening
a connection. The disposable database marker is checked before preparing test
data or starting the application. There is no remote/production opt-in.

The app's build and server receive explicit local Auth/database values. Personal
`.env.local` values for those keys cannot override them. Demo credentials, cron
secrets, and Sentry/Arcjet credentials are explicitly cleared. Next still reports
`.env.local` in its environment-file list; it does not override these test values.

## Journeys and test data

`e2e/journeys.e2e.ts` covers:

1. Owner password login, project creation with an assigned client, persisted
   assignment/details, and a persisted invitation created through the UI.
2. New-client invitation acceptance, account creation, automatic portal login,
   fresh password login, and access to the owner-created project.
3. Invitation acceptance by an existing, signed-in client account and access to
   the assigned project after automatic server navigation.
4. Client approval of a deliverable milestone review, persisted approval and
   milestone status, reload, and owner visibility of the response.
5. Same-workspace client isolation and cross-workspace isolation through direct
   project URLs, project query parameters, approval URLs, and owner-only URLs.
   Both rendered UI and complete HTML/RSC payloads are checked for protected data.
6. Approval readiness during slow JavaScript delivery: disabled controls before
   hydration, followed by a real approval and a persisted status check.

The application shares invitation links manually; automatic email is not
configured. The suite reads the existing copy-link field. Deliverable approval
is implemented as a milestone review request rather than a file status. An
unauthorized project selection falls back to the client's assigned project;
tests assert that behavior rather than requiring a new error page or HTTP status.

Each test and retry creates UUID-namespaced `@deliverflow.test` accounts with
random passwords, workspaces, clients, and records. The Supabase admin API creates
real accounts; SQL arranges prerequisites and verifies persistence. Owner project
creation, invitation creation/acceptance, login, and client approval use the UI.
Fixture teardown removes only tracked users/workspaces, including trigger-created
workspaces and partially completed invitation accounts, even after failures.
Normal tests require no fixed accounts or credentials and do not share state.
If a process is force-killed before teardown, stop the disposable stack to remove
leftover data:

```sh
npm run e2e:stop
npm run e2e:db
```

`e2e:stop` discards only the dedicated E2E stack's database without a backup.

## Running and debugging

```sh
npm run test:e2e -- --list
npm run test:e2e -- --grep "assigned client approves"
npm run test:e2e -- --repeat-each=2
npm run test:e2e -- --headed
npm run test:e2e:ui
npx playwright show-report
npx playwright show-trace test-results/<failed-test>/trace.zip
```

Tests use roles, labels, accessible names, and auto-waiting assertions. The only
attribute selector identifies the existing unlabeled, readonly invitation link;
there are no style-dependent selectors, fixed sleeps, or new test IDs.

The HTML report is in `playwright-report/`; failure traces, screenshots, videos,
and error context are in `test-results/`. Artifacts can include local account
credentials or invite tokens: both directories and the environment file are
ignored by Git. CI uploads failure artifacts with seven-day retention. One worker
runs by default; CI retries once with new isolated data. `*.e2e.ts` keeps browser
tests out of Vitest's existing discovery without changing its configuration.

The separate `e2e` GitHub Actions job installs Chromium, prepares the dedicated
stack, runs the production-build journeys, saves failure artifacts, and stops the
stack even on failure. No production secrets are required.

## Other verification

```sh
npm run test
npm run e2e:integration
npm run typecheck
npm run lint
npm run e2e:build
```

`e2e:integration` runs the existing `test:integration` command with the guarded
local database/Auth environment. `e2e:build` runs the existing `build` command with
that environment. Every `test:e2e` run also builds before starting the server, so
it cannot accidentally use a build containing another environment's public keys.

## Scope and known limitations

Only Chromium desktop is configured initially. File upload/download, invitation
email delivery, payment flows, and mobile/other browser coverage are outside this
initial critical-journey suite. Fixtures do not bypass the new-user database
trigger or modify authentication/authorization behavior. Application regressions
are allowed to fail the suite and CI; they are not skipped or marked as expected
failures to produce a green run.

Reproduced defects and their subsequent repairs are recorded
separately in [e2e-known-issues.md](./e2e-known-issues.md).

## Verification on December 1, 2026

| Check                                                              | Result                                                                              |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| `npm run test`                                                     | 111 passed: 100 existing tests and 11 new E2E environment safety checks             |
| `npm run e2e:integration`                                          | Existing database integration suite: 31 passed                                      |
| `npm run typecheck`                                                | Passed                                                                              |
| `npm run lint`                                                     | Passed, including after failure artifacts were generated                            |
| Existing `npm run build`, invoked by the guarded Playwright server | Passed                                                                              |
| `npm run test:e2e -- --repeat-each=2`                              | 8 passed, 2 failed: new-client onboarding reproduced the same existing defect twice |

At initial implementation, the owner, existing-client invitation, approval, and
authorization/isolation journeys passed both repetitions. New-client fresh-login
and project-access assertions were blocked by the account-creation defect.
The supplied subsequent GitHub Actions log reproduced that defect and recorded
one approval failure that passed on retry. See the repair notes below.

A fresh stack bootstrap with the final port configuration also passed the owner
journey and all 31 integration tests. A subsequent database check found zero
Auth users, clients, projects, and invitations. The only remaining workspace was
the `Legacy Workspace` inserted by the existing migration history; no fixture
workspaces remained. The dedicated stack was then stopped and discarded.

## Initial infrastructure files

- `playwright.config.ts`, `e2e/journeys.e2e.ts`, and `e2e/support/{environment,fixtures,ui}.ts`
- `e2e/supabase/config.toml` and `scripts/e2e.mts`
- `tests/e2e-environment.test.ts`
- `package.json`, `package-lock.json`, `.gitignore`, and `eslint.config.mjs`
- `.github/workflows/ci.yml`
- `README.md`, `docs/e2e-testing.md`, and `docs/e2e-known-issues.md`

The initial infrastructure change did not modify application source, business
logic, authorization checks, application migrations, existing tests, or Vitest
configurations.

## CI repair on December 2, 2026

The follow-up repair changes the invitation profile preparation, completion
actions/card, and approval hydration/refresh ordering in:

- `src/features/invitations/{invite-data,actions}.ts`
- `src/features/invitations/accept-invite-card.tsx`
- `src/features/client/portal/approval-actions-card.tsx`

Regression coverage was added in `src/features/invitations/actions.test.ts`,
`tests/integration/client-invitation.integration.test.ts`, and the existing
`e2e/journeys.e2e.ts`. The invitation integration tests exercise real local Auth,
database triggers, transactions, and password login; only the connection provider
and unused Next request context are supplied by the test harness. Action unit
tests additionally verify redirect ordering and the login fallback. No existing
assertions were weakened and no retries or timeouts were increased.

Validation after the repair:

| Check                                                                | Result                                                         |
| -------------------------------------------------------------------- | -------------------------------------------------------------- |
| `npm run test`                                                       | 117 passed                                                     |
| `npm run e2e:integration`                                            | 35 passed, including the four new invitation integration tests |
| `npm run typecheck` and `npm run lint`                               | Passed                                                         |
| Existing production build invoked by the guarded Playwright server   | Passed in CI mode                                              |
| Full Playwright suite with `CI=true`, `--repeat-each=2 --retries=0`  | 12 passed, zero retries                                        |
| Both approval journeys with `CI=true`, `--repeat-each=5 --retries=0` | 10 passed, zero retries                                        |

The final full-suite run includes invitation acceptance, fresh client password
login, persisted approvals, slow-script hydration, and tenant isolation. These
were local CI-mode runs against the dedicated disposable stack. The remote
GitHub Actions job must be rerun after the repair is pushed.
