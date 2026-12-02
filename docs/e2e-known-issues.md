# Application issues found by E2E testing

These findings concern existing application behavior. The E2E change does not
modify authentication, authorization, invitation logic, database triggers, or UI.

## New-client invitation account creation fails

Reproduction on the dedicated local Supabase stack with the current schema and
security baseline:

1. Sign in as an owner and create an invitation at `/admin/clients`.
2. Create a project assigned to that invited client.
3. Open the invitation link in a fresh browser context.
4. Enter a valid password and confirmation, then choose **Create account**.

Expected: the invitation is accepted, the client record is linked to the new
account, and the client can sign in and access the assigned project.

Observed: the invitation page displays “We could not finish setting up this
account. Please ask your project owner for a new invite.” The client cannot
complete onboarding. The new-client E2E journey intentionally remains a failing
regression test, including in CI; it is neither skipped nor marked as an expected
failure. Its later fresh-login and project-access assertions cannot run until
account creation is fixed separately.

The current database trigger
[`public.handle_new_user`](../supabase/migrations/0007_current_security_baseline.sql)
creates a profile synchronously after an Auth user is inserted. After calling
`auth.admin.createUser`,
[`acceptClientInviteWithPassword`](../src/features/invitations/invite-data.ts)
queries for that profile and throws `profile_exists` whenever one exists. Its
catch handler deletes the new Auth user and returns the observed error. This
conflict explains the reproduced failure without requiring a test-specific
trigger change or an authentication bypass.

## Signed-in invitation continuation

Observed while testing the existing-account branch: after **Accept invite**, the
invitation persists as accepted but the browser stays on `/invite/<token>` and
renders “This invite has already been used.” The existing **Go to login** link
continues to the authenticated portal; project access then works.

The suite follows that existing link and verifies persisted acceptance and
project access. The likely cause of the missing automatic navigation is that
the server-rendered accepted-invite state replaces `AcceptInviteCard` before its
success effect navigates to the dashboard. This cause is an inference from the
page/card code; no navigation behavior was changed for the tests.
