# Application issues found by E2E testing

These defects were first reported by the E2E suite and repaired on December 2,
2026 after the CI failure was investigated. No database trigger, RLS policy,
tenant-access rule, or credential guard was changed.

## Resolved: new-client invitation account creation

Reproduction on the dedicated local Supabase stack with the current schema and
security baseline:

1. Sign in as an owner and create an invitation at `/admin/clients`.
2. Create a project assigned to that invited client.
3. Open the invitation link in a fresh browser context.
4. Enter a valid password and confirmation, then choose **Create account**.

Expected: the invitation is accepted, the client record is linked to the new
account, and the client can sign in and access the assigned project.

Before the repair, the invitation page displayed “We could not finish setting up this
account. Please ask your project owner for a new invite.” The client could not
complete onboarding. The original new-client regression failed consistently in
CI and locally. It remains enabled, including its fresh-password-login and
assigned-project-access assertions.

The current database trigger
[`public.handle_new_user`](../supabase/migrations/0007_current_security_baseline.sql)
creates a profile synchronously after an Auth user is inserted. After calling
`auth.admin.createUser`,
[`acceptClientInviteWithPassword`](../src/features/invitations/invite-data.ts)
previously rejected any profile for the new user. Its catch handler then deleted
the new Auth user and returned the observed error.

The repair reuses only the profile matching the newly created Auth user ID,
client role, and invited email. A conditional upsert links it to the invited
workspace within the same transaction as client linking and invitation
acceptance. Owner profiles and profiles for other emails remain protected.
Real Supabase integration tests cover successful registration/password login,
reused invitations, an existing owner account, expiry, and mismatched client email.

## Resolved: invitation completion navigation

Before the repair, after **Accept invite**, the
invitation persists as accepted but the browser stays on `/invite/<token>` and
renders “This invite has already been used.” The existing **Go to login** link
continues to the authenticated portal; project access then works.

Revalidation replaced `AcceptInviteCard` with the accepted-invitation page before
the card's success effect could navigate. The server action now completes new
client password authentication and redirects to `/client/overview` after cache
invalidation. Signed-in acceptance also redirects from the server action. The
existing-account E2E test now requires automatic navigation rather than clicking
the old continuation link. If automatic password sign-in fails after account
creation, the card retains its ready-account message and provides **Go to login**.

## Resolved: approval hydration and pending display

The CI log also showed an approval timeout that passed on retry. Delaying the
real application JavaScript locally reproduced an enabled approval button before
its click handler was attached, leaving an opportunity for input or clicks to be
lost. This matches the [hydration behavior described by Playwright](https://playwright.dev/docs/navigations#hydration).

Approval response fields and both decision buttons now remain disabled until
hydration completes. No approval mutation or permission check changed. A browser
regression holds script requests, verifies that the server-rendered controls are
disabled, releases the unchanged scripts, and then approves through the real UI
and checks the persisted decision. The original approval journey is unchanged.

A later stress run also captured a successful approval response containing the
updated `approved` review while the browser stayed pending. The component called
`router.refresh()` after the action had already revalidated and returned the new
page tree. That redundant refresh was removed from both approval decisions so
the action's revalidation supplies the UI update without a competing transition.

No test is skipped, marked as an expected failure, or given a longer assertion
timeout to hide these defects. Validation commands and results are recorded in
[e2e-testing.md](./e2e-testing.md).
