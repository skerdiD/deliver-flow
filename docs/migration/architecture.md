# Target architecture and migration decisions

## Boundaries and current state

The original Next.js app remains at the repository root and `src/`, unchanged in product behavior. Its baseline is commit `9da3818d20eb0671e17c7bb7b9ae467d2bcb182b`. Three npm workspaces now separate the applications. Phase 2 implements all 82 backend endpoints. Phase 3 implements every frontend product route in the [inventory](inventory.md) using the preserved components. Original Next files remain available for Phase 4 comparison and Phase 5 cleanup. See the Phase 3 section below for frontend behavior.

```mermaid
flowchart LR
    Browser[React 19 / Vite / React Router] -->|same-origin /api and HttpOnly cookies| Express[Express 5 middleware and controllers]
    Browser --> Query[TanStack Query cache]
    Express --> Services[Application services]
    Services --> Drizzle[Drizzle / PostgreSQL]
    Services --> Auth[Supabase Auth]
    Services --> Storage[Private Supabase Storage]
    FrontendShared[Browser-safe shared schemas and types] --- Browser
    FrontendShared --- Express
```

`frontend/` contains React entry, router, API adapters, QueryClient, public environment validation and React monitoring. `backend/` separates app factory from listening process, middleware, routes, controllers, services, validation and database configuration. `shared/` contains only browser-safe Zod contracts and telemetry filtering; no environment values, backend dependencies or database connection may be imported there.

Use Node 22 LTS (minimum 22.13 for the selected tooling), npm, TypeScript strict mode, Express 5 and native Fetch. The Vite version is aligned with Vitest's Vite major to avoid incompatible plugin types; selected Vite/jsdom/Node Arcjet versions address advisories encountered during Phase 1. Existing legacy dependencies are retained for comparison, not broadly upgraded.

## Session architecture

Use a same-origin backend-for-frontend session with **backend-owned HttpOnly cookies**, Supabase Auth and `@supabase/ssr`. Production serves the React site and reverse-proxies `/api` to Express under one HTTPS origin. Development Vite proxies `/api` to `127.0.0.1:4000`, preserving Origin. A split-origin deployment must use explicitly allowed origins on the same site; unrelated-site cookies are not supported by this architecture's `SameSite=Lax` policy.

Reasons: preserve ordinary authenticated browser navigation to the existing file-download URLs, keep refresh tokens out of JavaScript, and let Supabase handle session refresh. The auth/login/logout/signup/demo/invitation endpoints are implemented in Phase 2 using this architecture.

The `requireAuthentication` foundation creates a request-local Supabase server client, reads cookies, uses supported `auth.getUser()` validation, and appends refreshed cookies. Cookies explicitly use `HttpOnly`, path `/`, `SameSite=Lax`, and `Secure` in production. API responses disable caching. Do not use a service-role key to validate a browser identity; use the public key plus the user's session. The backend-only service role is reserved for existing administration/storage operations.

The identity service loads the full profile by verified Auth user ID and returns owner/client role plus trusted workspace; Phase 2 connects this one implementation to membership middleware and all resource services. Active clients must have a matching active, nonarchived, nondeleted client row. All role/resource authorization then uses this server-owned context. Frontend guards are navigation conveniences only. Do not trust client-submitted profile/workspace/client identifiers or Auth user metadata.

The API client always sends credentials and the `X-Requested-With: DeliverFlow` header. For every unsafe browser request, Express requires both the exact allowed Origin and this custom header. CORS allows credentialed requests only from configured exact origins; browser preflight enforces the header requirement. A future cron machine route must validate its dedicated secret independently; the preserved GET cron invocation does not require browser CSRF headers. No wildcard credentialed CORS or request-host-derived invitation base URL is allowed.

Supabase manages refresh in the request-local server client; the frontend never retries failed mutations. Phase 2 real local Auth tests verify concurrent refresh, expired/revoked refresh credentials, signout, old-cookie conversion and invitation completion. Cookies remain local to the browser, so signout should invalidate Supabase refresh credentials and clear every session cookie chunk. Existing access-token revocation behavior must be measured rather than assuming immediate JWT invalidation.

On successful login, signup/demo completion, invite completion, signout or session change, call `updateQueryIdentity` before showing another identity's UI and broadcast a nonsecret `deliverflow:identity` storage event. Phase 1 supplies cache cancellation/clearing and session-expired listeners; frontend lifecycle wiring awaits Phase 3. Do not run a Supabase browser Auth session in parallel with backend-owned cookies. The browser SDK remains available only for operations compatible with these boundaries; private file access continues through Express.

## Database and storage

Keep `src/db/schema.ts`, `src/db/relations.ts`, `drizzle/` and `supabase/` canonical during transition. Backend database factory imports those exact definitions; tsup bundles the definitions so emitted Node code runs independently of root source. It lazily creates a `postgres` client with `prepare:false`, bounded pool/connect timeout, and a close hook. Creating the app does not require a database; health is liveness, not readiness.

Drizzle's database role may bypass RLS. Every migrated service must repeat existing workspace, assignment, lifecycle and visibility constraints. RLS remains a separate protection for Data API access. Preserve all 18 tables, FKs (including assignment composite keys), enums, checks, indexes, policy grants, functions, triggers, migration journal and data. Phase 1 neither connects to nor modifies a database.

Retain transaction boundaries for project assignment/payment replacement, invitation acceptance, approval/milestone response, feedback notifications and storage quota reservations. Preserve current money units/currency separation, status translations and timestamp serialization. Move React `cache()` behavior to appropriately scoped request services or TanStack Query; never globally memoize user-specific database responses.

Uploads remain backend-mediated multipart requests. Phase 2 uses Busboy as the bounded streaming parser and preserve single-file 25MiB default, extension/declared MIME/magic-byte validation, managed randomized object paths, checksum, quota reservation/release, replacement delta, soft deletes and cleanup-job compensation. JSON limit is separately 1MiB. Never use the JSON parser limit as the upload policy. Signed download URLs default to 120 seconds and preserve the existing authenticated 302 routes, cache headers and view tracking.

## Request and error flow

Request ID/logging → security headers → explicit credentialed CORS → local rate limiter → Origin/header CSRF guard → bounded JSON parsing → Node Arcjet rules → route → Zod validation → controller → service → database/external service → JSON. Resource authorization belongs inside services as well as general role middleware. Express 5 forwards rejected async handlers to the central error handler.

`AppError` exposes a stable code, safe message and optional field arrays. Every API error includes a generated request ID. Unknown routes are 404; invalid JSON 400; schema errors 422; unauthenticated 401; forbidden 403; conflicts 409; too large 413; rate limits 429; internal failures 500. Existing file downloads can also return 502; temporarily unavailable dependencies use 503. Internal stack/SQL/credential details never enter responses.

Logs contain only generated request ID, method, status and duration. No URL, query, header, cookie, body, invitation token, file path, signed URL or email is logged. Proxy trust defaults to zero; set a bounded hop count only for the actual deployment topology. Local rate limiting is per process; any future multi-instance deployment must provide a shared limiter or equivalent edge enforcement before scaling.

Helmet preserves deny framing, nosniff, referrer policy and production HSTS, plus restrictive permissions policy. Arcjet retains shield, bot rules and token bucket settings; absent local credentials use the local limiter, while production requires complete integration configuration. Arcjet denial/errors fail closed. Live decisions remain unverified without a test key.

The server binds configured host/port, handles listen failures, and drains HTTP plus database/Sentry on SIGINT/SIGTERM with a 10-second deadline. SIGKILL/process crashes cannot drain. Windows signal behavior is separately tested where supported.

## Frontend preservation and state

Vite imports the original global CSS directly and scans both frontend and legacy React source for Tailwind v4 utility classes. It serves the existing root `public/` at identical URLs; a small Vite plugin serves/emits the original favicon byte-for-byte at `/favicon.ico`, avoiding a duplicate public file that would conflict with the existing Next favicon route. There are no Next font-loader or downloaded font assets in the original layout; Tailwind's system font stack remains unchanged. Reuse shadcn/Radix, theme provider, toaster and compatible UI components directly while feature modules are migrated.

`@/` resolves to each workspace's own source; frontend `@legacy/` temporarily references root `src/` for proven browser-safe components. Tiny frontend `lib/utils` and `lib/theme` bridges satisfy their existing imports. This is a transition aid, not authorization to import Server Actions or server modules into the browser. Backend resolves only the canonical Drizzle schema alias needed by existing relations. Shared exposes no backend code.

React Router owns nested layouts, protected routes, dynamic segments, redirects, not-found and error boundaries as pages migrate. Preserve every original URL and query rule, particularly `/client/dashboard`, the four client `[id]` compatibility paths, `/admin/tasks`, safe login `next`, invalid-account errors and analytics range. The Phase 1 router mounts at `/` only; it does not claim migrated product routes.

TanStack Query handles remote server state (30s default stale time, no automatic retries); RHF/Zod retain form state/validation and React state/context remain for local UI. Use identity-prefixed keys and invalidate all views formerly named by `revalidatePath`, including owner and client notifications, summaries, detail data and related lists. Preserve optimistic/pending/error/empty states and avoid duplicate refresh/navigation transitions.

The typed Fetch client supports configurable base, JSON, FormData, empty responses, credentials, aborts, standardized errors and session-expiration events. Feature adapters must validate untrusted response shapes using Zod. It intentionally does not replay mutations after auth errors. Runtime configuration exposes only explicit `VITE_` public keys; secret examples are only under backend.

Sentry React/Node are production-DSN opt-in. The shared scrubber removes request/user/context/extra/breadcrumb/message data and exception values; automatic tracing is disabled in the foundation. No source-map upload or monitoring service call is performed by these builds. Root React error markup and copy are retained. Live telemetry delivery and any parity-safe tracing remain later verification work.

## SEO, hosting and transition

Preserve the original root title template/description, each page metadata export, favicon and any existing social metadata; all metadata source modules are cataloged. Original landing title is `Client delivery, made clear`. A bare SPA head update does not preserve crawler/share behavior. Before public-page cutover, add build-time React Router prerendering for anonymous public pages (with no duplicated page implementation), emitting their exact head tags/body and appropriate protected-page cache behavior. Dynamic authenticated requests at `/` must retain the legacy role redirect through a same-origin session gate. Invitation pages require no-store response handling and token privacy rather than static indexing. This SEO work is Pending alongside page migration; the Phase 1 index only preserves the root default title/description.

Production assumptions: frontend static hosting with deep-link rewrite and exact cache/security headers; `/api` reverse proxy to a standalone long-running Node service; PostgreSQL/Supabase retained; daily scheduler invokes the preserved secret-protected payment scan. Do not deploy Vite's development/preview server as production hosting. Vercel's existing Next deployment and cron configuration remain in place until a verified deployment phase. No production deployment or remote mutation is part of Phase 1.

Commands and evidence are in [verification.md](verification.md). Design references: [Express 5 migration](https://expressjs.com/en/guide/migrating-5/), [Vite guide](https://vite.dev/guide/), [Tailwind Vite integration](https://tailwindcss.com/docs/installation/using-vite), [Arcjet Node reference](https://docs.arcjet.com/reference/nodejs/). Repository source remains authoritative for product behavior.

## Phase 2 implementation and integration boundary

Express now mounts all 82 endpoints from the contract. The original canonical schema/relations and all SQL migrations remain unchanged at the root during comparison; backend queries, connections and business services live under backend/src. The emitted Node bundle includes the canonical definitions and has no Next/React runtime dependency. Existing seed/reset/screenshot CLIs remain available without a Next runtime. No destructive migration or data rewrite was performed.

Service functions use a request-scoped dependency context (standard Node AsyncLocalStorage) for the existing deeply nested query helpers: lazy Drizzle database, request-local Supabase client, validated environment and memo table. The scope contains no Express Request/Response, and is newly allocated for every request. A memo key includes the actual function and argument identities. This preserves request-level React cache behavior without cross-user data reuse. Authentication changes clear the request memo. The app factory accepts a real database for local integration; server.ts passes and closes its own pool, while factory-owned pools have an explicit close hook.

General owner/client membership middleware queries trusted profiles after auth.getUser. Services independently enforce workspace, active-client, assignment, ownership, lifecycle and visibility conditions. Session-only invite acceptance deliberately runs before active-client eligibility: an unlinked client can authenticate and finish onboarding, but cannot access portal resources. Login may return CLIENT_MISSING while setting an authenticated cookie for this exact existing workflow. The frontend should retain the original login query messages and allow reopening the invite.

Supabase cookie writes update both the response and request-local cookie map. Existing matching cookie names are converted to HttpOnly, path /, SameSite=Lax and Secure in production even without refresh. Logout revokes supported Supabase refresh credentials and clears all session cookie chunks. Real local concurrent refresh and revoked-refresh tests pass. Already-issued access JWTs follow Supabase expiration semantics; no claim of instantaneous JWT revocation is made. Cross-tab cache invalidation is a frontend Phase 3 responsibility.

Busboy 1.6 parses multipart after membership and path validation. Only one file is retained in bounded memory up to the configured limit (25MiB default); five bounded fields, six parts, bounded header pairs and a total byte ceiling protect against multipart overhead. Services use native File/FormData as a transport-neutral adapter for the preserved validators. Path IDs override submitted metadata. Uploads never write temporary disk files. The Node server request/header timeouts remain bounded. See the [Busboy API](https://github.com/mscdex/busboy#api) and [Supabase server-side Auth guide](https://supabase.com/docs/guides/auth/server-side/advanced-guide).

APP_URL must be an exact FRONTEND_ORIGINS member; when omitted it defaults to the first configured allowed origin. Invitation links never use the incoming Host/forwarded headers. The exact payment cron URL authenticates its dedicated secret before browser CSRF handling; validated machine POST/GET calls keep their existing behavior. No other route bypasses CSRF. The cron retains the existing due-window setting NOTIFICATION_PAYMENT_DUE_WINDOW_DAYS, secret fallback, recipient checks and dedupe keys. Hosting must provision the existing 09:00 UTC daily schedule during deployment.

Shared exports /domain/_ and /schemas/_ are browser-safe. Responses preserve source DTOs with JSON timestamps; dashboard icon functions become stable iconKey strings. Generated response validators are checked against their TypeScript DTOs and applied at the HTTP boundary. React consumers must map those keys to the same icons and preserve all original UI states. The backend does not cache user data between requests or implement browser filtering/pagination that previously lived in components.

Baseline transaction behavior is preserved, including the separate payment-summary replacement in project create/edit. Approval response and its milestone/notifications remain atomic; real database failure injection verifies rollback. Additional conditional transitions protect invite role/acceptance, pending approval conflicts and storage quota changes. No new table/index/function/policy was added to the application schema. Temporary failure-injection triggers exist only during guarded local integration tests and are removed in finally blocks.

## Phase 3 frontend architecture

frontend/src/pages contains the original page bodies with typed React Router loaders. frontend/src/layouts/protected-layout.tsx preserves the owner/client shells with Outlet; every protected child also checks the trusted session before loading data. These checks are UX boundaries; Express independently authorizes all resources. Six compatibility redirects retain the original final URLs. Unknown protected routes pass through role guards before 404 rendering.

frontend/src/api separates auth/session, owner reads, portal reads, notifications, invitations and shared transport/query/mutation helpers. Existing feature action modules retain component-facing signatures and original result messages while issuing REST requests. The Fetch client defaults to /api, sends credentials and the required CSRF header, supports JSON/FormData/204/AbortSignal, and never retries mutations. Native download anchors use apiHref to reach Express and its authorized signed-URL redirect.

TanStack Query uses stable private/path keys, 30-second read freshness and a five-second trusted-session cache. Identity changes cancel and clear cached data; auth mutations force session refresh before navigating. Per-loader QueryObserver subscriptions cancel the shared transport only when its last consumer disappears. Existing component-owned pending states, optimistic local edits and validation remain. Active notification queries keep the bell and page coherent after reads. Resource mutations invalidate the private namespace because project/financial/notification aggregates cross feature boundaries; React Router revalidates the affected visible tree without replacing its retained UI design.

Public HTML is generated by Vite's separate SSR build and scripts/prerender-frontend.mjs from the same React components. The deployed runtime is static files plus Express, with no Next process or React SSR server required. React 19 manages title/description/noindex metadata after mount. No OG/Twitter fields are invented where the baseline had none. Prerendered form fields are disabled until handlers are ready; original runtime states/classes remain intact. The empty app.html shell carries noindex metadata and contains no private data.

For a same-origin static host, serve /index.html for /, /login/index.html for /login and /login/, and /signup/index.html for /signup and /signup/. Proxy /api/\* unchanged to Express, preserve public/assets paths, and use /app.html for /admin and /client routes and single-token /invite/:token URLs. Return /404.html with HTTP 404 for unknown public page URLs; this file preserves the original title, noindex and light/dark 404 styles. Vite preview applies these rules locally. Avoid rewriting an API request to the SPA. Set VITE_API_BASE_URL to the API prefix, including /api, for any explicit same-site origin configuration. The backend allowlist/APP_URL must match the frontend origin; the production HTTPS topology still needs deployment verification.

The standalone browser source has no imports from next, @sentry/nextjs, backend code, database clients, privileged Supabase modules or the legacy source alias. next-themes is retained as a framework-independent React library. Public assets remain in the existing shared public directory; favicon bytes are preserved through the Vite plugin. All 325 cataloged original source/schema/migration/asset files retain their hashes.

## Phase 4 boundary corrections

The mutation adapter remains the single owner of private-query invalidation and the `deliverflow:data-changed` route refresh. Migrated components no longer issue the retained Next-specific extra refresh after the same mutation; the obsolete upload refresh effect is removed. Navigation still loads the destination through React Router. A real browser assertion checks one project detail request after milestone creation, alongside persisted data and visible results.

`scroll:false` navigation carries an explicit dashboard-scroll flag in location state. The root retains the current inner-main scroll for that navigation, resets it for ordinary page changes and restores recorded history positions. Window scrolling still uses React Router's ScrollRestoration. Protected layout reads now share their loader's AbortSignal, using the existing consumer-aware query observers.

Response-body failures follow the same safe network-error contract as initial Fetch failures; explicit aborts remain aborts and mutations are never replayed. Express validation accepts a safe operation-specific message resolver for the original portal/note copy while retaining schema field errors. URI decoding errors become `400 INVALID_PATH` without returning path or decoder details.

The Phase 4 audit checks the recorded Git tree directly, including previously uncataloged Drizzle metadata JSON. It separately verifies existing catalog hashes and normalizes only checkout CRLF/LF differences when comparing text to Git blobs. Built browser output is scanned for configured server-only values without printing those values. Public environment and cookie architecture are unchanged.

Public configuration properties are read individually from `import.meta.env`. Passing the whole object to a runtime Zod allowlist could embed an unknown `VITE_` value at build time. An isolated Vite build injects an unknown synthetic canary and asserts that it is absent from emitted browser files; the original code failed this probe and the correction passes it. No real secret is used. Configured server-secret scanning remains a separate check.
