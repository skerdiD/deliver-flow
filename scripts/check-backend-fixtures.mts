import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import postgres from "postgres";
import { databaseMarker, getE2EConfig } from "../e2e/support/environment";

const config = getE2EConfig();
const phase = process.argv[2] ?? "phase2";
if (phase !== "phase2" && phase !== "phase3")
  throw new Error("Expected phase2 or phase3 evidence destination.");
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
  const [counts] = await sql`select
    (select count(*)::integer from auth.users) as auth_users,
    (select count(*)::integer from public.clients) as clients,
    (select count(*)::integer from public.projects) as projects,
    (select count(*)::integer from public.client_invitations) as invitations,
    (select count(*)::integer from public.project_files) as files,
    (select count(*)::integer from public.project_file_cleanup_jobs) as cleanup_jobs,
    (select count(*)::integer from storage.objects where bucket_id='project-files') as stored_files,
    (select count(*)::integer from public.workspaces where id<>'00000000-0000-4000-8000-000000000000') as test_workspaces,
    (select count(*)::integer from pg_trigger where tgname like 'phase2_fail_%') as failure_triggers`;
  for (const [name, count] of Object.entries(counts))
    assert.equal(count, 0, `Fixture resources remain: ${name}`);
  const evidence = {
    verifiedAt: new Date().toISOString(),
    endpoint: "dedicated loopback E2E database",
    counts,
    note: "Read-only check; pre-existing all-zero legacy workspace preserved.",
  };
  await writeFile(
    `docs/migration/evidence/${phase}-fixture-cleanup.json`,
    JSON.stringify(evidence, null, 2) + "\n",
  );
  console.log(JSON.stringify(evidence, null, 2));
} finally {
  await sql.end();
}
