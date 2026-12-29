import { writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import postgres from "postgres";
import { databaseMarker, getE2EConfig } from "../../e2e/support/environment";

const config = getE2EConfig();
const sql = postgres(config.databaseUrl, {
  max: 1,
  prepare: false,
  connect_timeout: 5,
});
try {
  const [marker] =
    await sql`select to_regnamespace(${databaseMarker}) is not null as prepared`;
  assert.equal(
    marker.prepared,
    true,
    "Dedicated disposable database marker required",
  );
  const [counts] = await sql`
    select
      (select count(*)::integer from auth.users) as auth_users,
      (select count(*)::integer from public.clients) as clients,
      (select count(*)::integer from public.projects) as projects,
      (select count(*)::integer from public.client_invitations) as invitations,
      (select count(*)::integer from public.project_files) as file_records,
      (select count(*)::integer from storage.objects where bucket_id = 'project-files') as stored_files,
      (select count(*)::integer from public.project_file_cleanup_jobs) as cleanup_jobs,
      (select count(*)::integer from public.workspaces where id <> '00000000-0000-4000-8000-000000000000') as test_workspaces,
      (select count(*)::integer from pg_trigger where not tgisinternal and tgname like 'phase%fail%') as failure_triggers
  `;
  // Dedicated disposable stack only; assertions never delete data.
  for (const count of Object.values(counts))
    assert.equal(count, 0, "Fixture data remains in the fresh local stack");
  const evidence = {
    verifiedAt: new Date().toISOString(),
    endpoint: "dedicated loopback E2E database",
    counts,
    note: "Read-only cleanup verification; the canonical Legacy Workspace is retained. No resources deleted by this script.",
  };
  await writeFile(
    "docs/migration/evidence/phase4/fixture-cleanup.json",
    JSON.stringify(evidence, null, 2) + "\n",
  );
  console.log(JSON.stringify(evidence, null, 2));
} finally {
  await sql.end();
}
