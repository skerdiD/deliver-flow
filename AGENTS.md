# AGENTS.md — DeliverFlow

## 1. Project overview

DeliverFlow is a full-stack client portal and project delivery management
application for freelancers and their clients.

It currently uses Next.js with TypeScript, Supabase, PostgreSQL, Drizzle ORM,
Tailwind CSS, shadcn/ui and other supporting libraries.

The current engineering objective is to migrate the entire application
from Next.js to a standalone React frontend and a standalone Express.js
backend while preserving the existing product.

This is an architectural migration with strict functional and visual parity.

## 2. Primary migration objective

Replace the existing Next.js architecture with:

- React 19
- Vite
- TypeScript
- React Router
- Node.js
- Express.js 5
- REST API
- PostgreSQL
- Drizzle ORM
- Supabase Auth
- Supabase Storage

The final application must preserve all existing user-facing functionality,
business rules, security guarantees, application data, pages, components,
design and interactions.

The existing application is the source of truth for expected behavior.

Do not redesign the application.

Do not simplify existing functionality.

Do not remove features because they are difficult to migrate.

Do not introduce unrelated product features.

## 3. Mandatory preservation requirements

Preserve every existing:

- Public page
- Authentication page
- Dashboard page
- Owner or administrator page
- Client portal page
- Settings page
- Navigation item
- Application route and URL
- Dynamic route
- Query parameter behavior
- Redirect behavior
- Layout
- Sidebar
- Header
- Footer
- Breadcrumb
- Dialog
- Modal
- Dropdown
- Form
- Table
- Chart
- Card
- Button
- Icon
- Tooltip
- Notification
- Toast
- Loading state
- Skeleton
- Empty state
- Error state
- Confirmation message
- Validation message
- Search functionality
- Filtering functionality
- Sorting functionality
- Pagination functionality
- Responsive behavior
- Accessibility behavior
- Keyboard interaction
- Animation
- Theme
- Font
- Color
- Spacing
- Border
- Shadow
- Image
- Logo
- Static asset
- User workflow
- Business rule
- Permission rule
- Security protection

This list is not exhaustive.

Discover additional functionality directly from the repository and preserve it.

Reuse existing React components wherever technically possible.

Make only the framework-specific changes necessary for the migration.

Do not replace existing components with newly designed alternatives.

Preserve existing public-page metadata, SEO behavior and share previews
through an appropriate React/Vite-compatible solution.

## 4. Target technology stack

### Frontend

- React 19
- Vite
- TypeScript with strict type checking
- React Router
- TanStack Query for remote server state
- Tailwind CSS v4
- Existing shadcn/ui components
- Existing Radix UI components
- React Hook Form
- Zod
- TanStack Table
- Recharts
- Existing icon libraries
- Supabase browser SDK where appropriate
- Sentry React integration

Keep other existing compatible frontend dependencies when necessary.

### Backend

- Node.js using a supported LTS version
- Express.js 5
- TypeScript with strict type checking
- REST API
- Drizzle ORM
- PostgreSQL
- Supabase Auth
- Supabase Storage
- Zod
- Arcjet through its compatible Node.js integration
- Sentry Node.js integration

Use standard Express.js.

Do not introduce NestJS, Fastify, Next.js API routes, GraphQL,
tRPC, microservices or unnecessary architectural abstractions.

### Testing

- Vitest
- React Testing Library
- Supertest
- Playwright
- Existing database integration tests
- Existing RLS verification tests

### Tooling

- npm
- npm workspaces where appropriate
- ESLint
- Prettier
- GitHub Actions
- Existing local Supabase development workflow

## 5. Target repository structure

Use a single repository with separate frontend and backend applications.

The following structure is a guideline. Adapt it to the existing repository
when necessary while preserving clear architectural boundaries.

```text
deliver-flow/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── api/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── ui/
│   │   │   └── shared/
│   │   ├── context/
│   │   ├── features/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── lib/
│   │   ├── pages/
│   │   ├── routes/
│   │   ├── styles/
│   │   ├── types/
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── package.json
│   ├── vite.config.ts
│   └── tsconfig.json
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── db/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── validation/
│   │   ├── lib/
│   │   ├── utils/
│   │   ├── types/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── tests/
│   ├── package.json
│   └── tsconfig.json
│
├── shared/
│   ├── src/
│   │   ├── schemas/
│   │   ├── types/
│   │   └── constants/
│   └── package.json
│
├── supabase/
├── docs/
├── .github/
├── AGENTS.md
├── package.json
├── package-lock.json
└── README.md
```

Avoid creating empty folders or unnecessary files solely to match this
example.

Shared code must be browser-safe and must never import backend-only
dependencies, environment secrets or database connections.

## 6. Backend architecture rules

Use a conventional, understandable Express architecture.

Request flow:

HTTP request
→ Express middleware
→ Route
→ Validation
→ Controller
→ Service
→ Database or external service
→ HTTP response

### Routes

- Define HTTP methods and endpoint paths.
- Apply authentication, authorization and validation middleware.
- Delegate requests to controllers.
- Do not contain business logic.

### Controllers

- Handle HTTP-specific request and response responsibilities.
- Read validated input and authenticated user information.
- Call service functions.
- Return appropriate HTTP status codes and JSON.
- Do not contain database queries.
- Do not contain complex business rules.

### Services

- Implement application business rules.
- Perform database operations using Drizzle ORM.
- Enforce resource-level authorization.
- Handle transactions where required.
- Coordinate external services.
- Remain independent of Express request and response objects.

### Middleware

Use middleware for:

- Authentication
- General role authorization
- Request validation
- Security protections
- Request identification and logging
- Centralized error handling
- Unknown route handling

Resource-level permissions must also be enforced within the appropriate
service or database operations.

### Database

- Preserve the existing PostgreSQL database.
- Preserve Drizzle ORM.
- Preserve existing tables, columns, constraints and relationships.
- Preserve existing indexes.
- Preserve existing migrations and migration history.
- Preserve existing RLS and storage policies.
- Preserve database functions, triggers and scheduled jobs.
- Preserve existing transactional behavior.
- Preserve existing database data.

Do not replace Drizzle with Prisma or another ORM.

Do not reset, drop, truncate or recreate production databases.

Do not make destructive schema changes.

Avoid introducing a repository abstraction unless it solves a concrete
existing problem.

Use parameterized queries and safe Drizzle query construction.

### Error handling

Implement centralized error handling with a typed application error class.

Return consistent JSON errors with:

- A stable error code
- A user-safe message
- Optional field validation details
- A request identifier where appropriate

Never expose stack traces, internal SQL, credentials or sensitive
implementation details in production responses.

Use appropriate HTTP status codes including:

- 200
- 201
- 204
- 400
- 401
- 403
- 404
- 409
- 413
- 422
- 429
- 500

Choose codes according to the endpoint's actual semantics.

## 7. Frontend architecture rules

Use React functional components and TypeScript.

Preserve existing components and styling whenever possible.

### Routing

Use React Router for:

- Public routes
- Authentication routes
- Protected routes
- Nested layouts
- Dynamic routes
- Redirects
- Not-found pages
- Role-based navigation

Preserve all existing user-facing URLs.

Protected frontend routes improve user experience. The backend must
independently enforce authorization.

### API communication

Implement a centralized typed API client using the native Fetch API.

Use async/await consistently.

The API client must support:

- Configurable API base URL
- Authentication
- JSON requests and responses
- FormData and existing upload mechanisms
- Empty responses
- Standardized errors
- AbortSignal support
- Session expiration handling
- Appropriate request credentials
- Safe handling of authentication refresh

Do not duplicate fetch configuration across components.

Organize API functions by feature.

### State management

Use:

- TanStack Query for server state
- React useState for local UI state
- React Context for necessary shared application state
- React Hook Form for form state
- Zod for validation

Do not add Redux, Zustand or additional global state libraries unless
there is a concrete, documented requirement.

Use predictable query keys and correct cache invalidation.

Clear user-specific cached data when users sign out or switch identities.

Do not create unnecessary requests or request waterfalls.

### Components

- Preserve the existing component hierarchy where practical.
- Keep reusable UI components reusable.
- Separate API communication from presentation.
- Preserve loading, error and empty states.
- Preserve responsive layouts.
- Preserve existing accessibility behavior.
- Avoid unnecessary abstractions.
- Avoid unnecessary useEffect calls.
- Do not move backend business rules into React.

## 8. Authentication and security

Continue using Supabase Auth.

Migrate all existing authentication flows, including any:

- Registration
- Login
- Logout
- Session restoration
- Session refresh
- Email confirmation
- Password recovery
- Password reset
- OAuth callbacks
- User invitations
- Demo accounts
- Role-based redirects
- Account settings

Discover the actual flows from the repository.

Choose a secure session architecture compatible with the existing
application, frontend and backend deployment configuration.

Document the chosen approach.

The Express backend must validate authenticated identities using
supported Supabase mechanisms.

Do not trust client-provided user IDs, roles, workspace IDs or ownership
claims as proof of authorization.

Ensure:

- Workspace isolation
- Owner authorization
- Client authorization
- Project assignment restrictions
- File access restrictions
- Payment information restrictions
- Role-specific mutation restrictions
- Existing RLS guarantees
- Secure signed URL generation
- Safe session expiration and revocation behavior
- Existing demo account restrictions

Never expose:

- Supabase service-role keys
- Database connection strings
- Backend API secrets
- Private credentials
- Server-only environment variables

Only explicitly public frontend configuration may use VITE_ variables.

Preserve existing Arcjet and abuse-prevention behavior using compatible
Express or Node.js integrations.

Implement:

- Explicit CORS allowlists where required
- Appropriate security headers
- Safe request body limits
- Rate limiting
- File validation
- Appropriate cookie security when cookies are used
- CSRF protection when the selected authentication method requires it
- Safe redirect validation
- Appropriate secret management

Preserve existing file MIME type, extension, file signature and size
validation.

Do not weaken existing security to make tests pass.

## 9. Code quality standards

Write clean, practical and maintainable code suitable for a professional
full-stack TypeScript application.

Prefer conventional code that another developer can understand easily.

- Use descriptive names.
- Use async/await.
- Use strict TypeScript.
- Avoid any unless technically necessary and documented.
- Avoid unsafe type assertions.
- Avoid duplicated business logic.
- Avoid unnecessary classes.
- Avoid excessive abstraction.
- Avoid speculative architecture.
- Keep functions focused.
- Prefer named functions for controllers and services.
- Reuse existing utilities where appropriate.
- Keep comments focused on non-obvious decisions.
- Preserve existing naming conventions where sensible.
- Avoid unrelated formatting changes.
- Avoid unnecessary dependency upgrades.

Do not leave:

- Placeholder implementations
- Fake API responses
- Hardcoded production data
- Missing business rules
- Unimplemented functions
- Temporary authentication bypasses
- Disabled security protections
- TODOs representing incomplete migration work
- Unused legacy dependencies in the final application

## 10. Testing requirements

Preserve existing test coverage and migrate framework-specific tests.

Add tests for newly introduced architectural boundaries.

Test:

- Successful workflows
- Invalid input
- Unauthorized requests
- Forbidden requests
- Cross-workspace isolation
- Cross-client isolation
- Missing resources
- Conflicting operations
- Database errors
- File upload validation
- Signed URL authorization
- Authentication lifecycle
- Loading states
- Error states
- Form validation
- Cache invalidation
- Complete user journeys

Use realistic local test data and isolated test environments.

Do not use production data or production credentials for tests.

Do not delete meaningful tests simply because they fail after migration.

Do not weaken assertions to achieve passing results.

Capture existing application screenshots before migration when the
environment permits.

Compare migrated screens against the original application at equivalent
desktop, tablet and mobile viewport sizes.

## 11. Migration tracking

Maintain these documents throughout all migration phases:

- docs/migration/inventory.md
- docs/migration/progress.md
- docs/migration/api-contract.md
- docs/migration/architecture.md
- docs/migration/verification.md

The inventory must track all discovered:

- Pages
- Routes
- Components
- Server Actions
- Route Handlers
- Server-side queries
- Database operations
- Authentication flows
- Permissions
- External integrations
- Background jobs
- Tests
- User workflows

Each item must have a migration status and target implementation.

Use statuses:

- Pending
- In progress
- Implemented
- Verified
- Blocked

Never mark an item verified without supporting evidence.

Record the original Git commit as the migration baseline so that the
original implementation remains available for comparison.

Update migration documentation after every phase.

## 12. Git and repository safety

- Work on the current migration branch.
- Preserve existing Git history.
- Preserve unrelated user changes.
- Never use destructive Git commands.
- Never force-push.
- Never rewrite existing commits.
- Never commit secrets.
- Do not push to remote repositories.
- Do not deploy to production.
- Do not modify production databases or external services.

Keep the original application available until the replacement has been
implemented and verified.

Remove obsolete Next.js files only during the final cleanup phase,
after confirming their functionality has been migrated.

## 13. Execution expectations

Before beginning each phase:

1. Read AGENTS.md.
2. Inspect the current repository.
3. Read existing migration documentation.
4. Review previous phase results.
5. Check Git status.
6. Identify outstanding work.

During each phase:

- Implement the requested changes directly.
- Run relevant checks and tests.
- Investigate failures.
- Fix issues within the authorized scope.
- Continue until the requested phase is complete.
- Avoid stopping after providing a plan.

If a required external credential or service is unavailable, complete
all independent work and document the exact remaining verification gap.

Never claim a test passed if it was not executed.

Never claim complete functional or visual parity without verification.

## 14. Definition of completion

The migration is complete when:

- The frontend runs independently using React and Vite.
- The backend runs independently using Express.js.
- All existing user-facing features are preserved.
- All existing pages and URLs are supported.
- All existing UI components and design are preserved.
- All business operations are implemented.
- All necessary authorization checks are enforced.
- Database and storage security are preserved.
- Authentication works correctly.
- Existing integrations are operational.
- Relevant automated tests pass.
- Production builds succeed.
- CI configuration supports the new architecture.
- Documentation accurately describes the new architecture.
- No runtime dependency on Next.js remains.
- All migration inventory items are accounted for.
- Any remaining unverified behavior is explicitly documented.