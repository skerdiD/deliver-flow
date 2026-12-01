import { randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { eq, sql as query } from "drizzle-orm";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import * as relations from "@/db/relations";
import * as schema from "@/db/schema";

type Database = PostgresJsDatabase<typeof schema & typeof relations>;

const application = vi.hoisted(() => ({
  database: undefined as Database | undefined,
  workspaceId: "",
  ownerId: "",
}));

// Exercise the real data services and SQL; supply only the authenticated request
// context and its connection because these tests run outside a Next.js request.
vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({
  get db() {
    return application.database;
  },
}));
vi.mock("@/lib/supabase/auth", () => ({
  requireAdminWorkspace: async () => ({
    workspaceId: application.workspaceId,
    profile: { id: application.ownerId },
  }),
}));

import {
  archiveAdminClient,
  createAdminClient,
  deleteAdminClient,
  updateAdminClient,
} from "@/features/admin/clients/clients-data";
import {
  archiveAdminProject,
  createAdminProject,
  deleteAdminProject,
  updateAdminProject,
} from "@/features/admin/projects/projects-data";

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("Assignment integration tests require a local database URL.");
}
const databaseUrl = new URL(connectionString);
if (!["localhost", "127.0.0.1", "[::1]"].includes(databaseUrl.hostname)) {
  throw new Error(
    "Assignment integration tests only support a local database.",
  );
}

// Never migrate the configured database. Replay history in a database created
// exclusively by this suite, then remove only that database during cleanup.
const databaseName = `deliverflow_assignments_${randomUUID().replaceAll("-", "")}`;
const admin = postgres(connectionString, { max: 1, prepare: false });
databaseUrl.pathname = `/${databaseName}`;
const sql = postgres(databaseUrl.toString(), {
  max: 1,
  prepare: false,
  onnotice: () => {},
});
let databaseCreated = false;
const migrationName = "0013_project_assignment_workspace_integrity.sql";
const migrationDirectory = join(process.cwd(), "drizzle");
const migration = readFileSync(join(migrationDirectory, migrationName), "utf8");
const ids = {
  workspaceA: randomUUID(),
  workspaceB: randomUUID(),
  projectA: randomUUID(),
  projectB: randomUUID(),
  clientA: randomUUID(),
  clientB: randomUUID(),
  owner: randomUUID(),
  assignment: randomUUID(),
};
const projectConstraint = "project_assignments_project_workspace_fk";
const clientConstraint = "project_assignments_client_workspace_fk";

beforeAll(async () => {
  await admin`create database ${admin(databaseName)}`;
  databaseCreated = true;

  for (const file of readdirSync(migrationDirectory)
    .filter((file) => /^\d+.*\.sql$/.test(file) && file < migrationName)
    .sort()) {
    for (const statement of readFileSync(join(migrationDirectory, file), "utf8")
      .split("--> statement-breakpoint")
      .map((statement) => statement.trim())
      .filter(Boolean)) {
      await sql.unsafe(statement);
    }
  }

  await sql`
    insert into public.workspaces (id, name, slug) values
      (${ids.workspaceA}, 'Workspace A', 'assignment-test-a'),
      (${ids.workspaceB}, 'Workspace B', 'assignment-test-b')
  `;
  await sql`insert into auth.users (id, email) values (${ids.owner}, 'owner@assignment.test')`;
  await sql`
    insert into public.profiles (id, workspace_id, email, role)
    values (${ids.owner}, ${ids.workspaceA}, 'owner@assignment.test', 'owner')
  `;
  await sql`
    insert into public.clients (id, workspace_id, company_name, contact_name, email) values
      (${ids.clientA}, ${ids.workspaceA}, 'Client A', 'Client A', 'a@assignment.test'),
      (${ids.clientB}, ${ids.workspaceB}, 'Client B', 'Client B', 'b@assignment.test')
  `;
  await sql`
    insert into public.projects (id, workspace_id, name, slug) values
      (${ids.projectA}, ${ids.workspaceA}, 'Project A', 'assignment-project-a'),
      (${ids.projectB}, ${ids.workspaceB}, 'Project B', 'assignment-project-b')
  `;
  await sql`
    insert into public.project_assignments (id, workspace_id, project_id, client_id, assigned_by)
    values (${ids.assignment}, ${ids.workspaceA}, ${ids.projectA}, ${ids.clientA}, ${ids.owner})
  `;
  application.workspaceId = ids.workspaceA;
  application.ownerId = ids.owner;
});

afterAll(async () => {
  try {
    await sql.end();
    if (databaseCreated) {
      await admin`drop database ${admin(databaseName)}`;
    }
  } finally {
    await admin.end();
  }
});

async function withRollback(
  run: (tx: postgres.TransactionSql) => Promise<void>,
) {
  const rollback = new Error("Roll back isolated test changes");
  try {
    await sql.begin(async (tx) => {
      await run(tx);
      throw rollback;
    });
  } catch (error) {
    if (error !== rollback) throw error;
  } finally {
    application.database = undefined;
  }
}

async function withMigration(
  run: (tx: postgres.TransactionSql) => Promise<void>,
) {
  await withRollback(async (tx) => {
    await tx.unsafe(migration);
    await run(tx);
  });
}

// Use Drizzle's native transaction so service-level transactions use savepoints.
async function withApplicationDatabase(
  run: (database: Database) => Promise<void>,
) {
  const rollback = new Error("Roll back isolated application test changes");
  try {
    await drizzle(sql, { schema: { ...schema, ...relations } }).transaction(
      async (database) => {
        await database.execute(query.raw(migration));
        application.database = database;
        await run(database);
        throw rollback;
      },
    );
  } catch (error) {
    if (error !== rollback) throw error;
  } finally {
    application.database = undefined;
  }
}

describe("assignment migration preflight", () => {
  it.each([
    ["project", ids.projectB, ids.clientA],
    ["client", ids.projectA, ids.clientB],
    ["claimed workspace", ids.projectB, ids.clientB],
  ])(
    "refuses an existing cross-workspace %s without changing data or constraints",
    async (_, projectId, clientId) => {
      await withRollback(async (tx) => {
        const inconsistentId = randomUUID();
        // This succeeding before 0013 demonstrates the original privileged-write gap.
        await tx`
        insert into public.project_assignments (id, workspace_id, project_id, client_id)
        values (${inconsistentId}, ${ids.workspaceA}, ${projectId}, ${clientId})
      `;
        const before =
          await tx`select * from public.project_assignments order by id`;
        await expect(
          tx.savepoint((savepoint) => savepoint.unsafe(migration)),
        ).rejects.toMatchObject({
          code: "23503",
          message: expect.stringContaining(inconsistentId),
          hint: expect.stringContaining("no rows have been changed"),
        });
        expect(
          await tx`select * from public.project_assignments order by id`,
        ).toEqual(before);
        expect(
          await tx`
        select conname from pg_constraint where conname in (
          ${projectConstraint}, ${clientConstraint},
          'clients_id_workspace_unique', 'projects_id_workspace_unique'
        )
      `,
        ).toHaveLength(0);
      });
    },
  );
});

describe("database assignment tenant integrity (privileged SQL, independent of RLS)", () => {
  it("preserves existing assignments and allows same-workspace Drizzle inserts, upserts and relations", async () => {
    await withApplicationDatabase(async (database) => {
      expect(
        await database.execute(
          query`select id from public.project_assignments`,
        ),
      ).toEqual([{ id: ids.assignment }]);
      const [assignment] = await database
        .insert(schema.projectAssignments)
        .values({
          workspaceId: ids.workspaceB,
          projectId: ids.projectB,
          clientId: ids.clientB,
        })
        .returning();
      expect(assignment.workspaceId).toBe(ids.workspaceB);
      await database
        .insert(schema.projectAssignments)
        .values({
          workspaceId: ids.workspaceB,
          projectId: ids.projectB,
          clientId: ids.clientB,
        })
        .onConflictDoUpdate({
          target: [
            schema.projectAssignments.projectId,
            schema.projectAssignments.clientId,
          ],
          set: { assignedAt: new Date() },
        });
      const project = await database.query.projects.findFirst({
        where: eq(schema.projects.id, ids.projectB),
        with: { assignments: { with: { client: true } } },
      });
      expect(project?.assignments).toHaveLength(1);
      expect(project?.assignments[0].client.id).toBe(ids.clientB);
    });
  });

  it.each([
    ["project", ids.projectB, ids.clientA, projectConstraint],
    ["client", ids.projectA, ids.clientB, clientConstraint],
    ["claimed workspace", ids.projectB, ids.clientB, projectConstraint],
  ])(
    "rejects a cross-workspace %s on insert",
    async (_, projectId, clientId, constraint) => {
      await withMigration(async (tx) => {
        await expect(
          tx.savepoint(
            (savepoint) => savepoint`
        insert into public.project_assignments (workspace_id, project_id, client_id)
        values (${ids.workspaceA}, ${projectId}, ${clientId})
      `,
          ),
        ).rejects.toMatchObject({ code: "23503", constraint_name: constraint });
      });
    },
  );

  it.each([
    ["project_id", ids.projectB, projectConstraint],
    ["client_id", ids.clientB, clientConstraint],
    ["workspace_id", ids.workspaceB, projectConstraint],
  ])(
    "rejects changing an assignment's %s across workspaces",
    async (column, value, constraint) => {
      await withMigration(async (tx) => {
        await expect(
          tx.savepoint(
            (savepoint) => savepoint`
        update public.project_assignments set ${savepoint(column)} = ${value}
        where id = ${ids.assignment}
      `,
          ),
        ).rejects.toMatchObject({ code: "23503", constraint_name: constraint });
      });
    },
  );

  it.each([
    ["projects", ids.projectA, projectConstraint],
    ["clients", ids.clientA, clientConstraint],
  ])(
    "rejects moving assigned %s into another workspace",
    async (table, id, constraint) => {
      await withMigration(async (tx) => {
        await expect(
          tx.savepoint(
            (savepoint) => savepoint`
        update public.${savepoint(table)} set workspace_id = ${ids.workspaceB} where id = ${id}
      `,
          ),
        ).rejects.toMatchObject({ code: "23503", constraint_name: constraint });
      });
    },
  );

  it("retains duplicate-assignment rejection", async () => {
    await withMigration(async (tx) => {
      await expect(
        tx.savepoint(
          (savepoint) => savepoint`
        insert into public.project_assignments (workspace_id, project_id, client_id)
        values (${ids.workspaceA}, ${ids.projectA}, ${ids.clientA})
      `,
        ),
      ).rejects.toMatchObject({
        code: "23505",
        constraint_name: "project_assignments_project_client_unique",
      });
    });
  });

  it.each([
    ["projects", ids.projectA],
    ["clients", ids.clientA],
    ["workspaces", ids.workspaceA],
  ])("retains assignment cascades when deleting %s", async (table, id) => {
    await withMigration(async (tx) => {
      await tx`
        insert into public.project_assignments (workspace_id, project_id, client_id)
        values (${ids.workspaceB}, ${ids.projectB}, ${ids.clientB})
      `;
      // Profiles intentionally restrict workspace deletion in the existing schema.
      if (table === "workspaces") {
        await tx`delete from auth.users where id = ${ids.owner}`;
      }
      await tx`delete from public.${tx(table)} where id = ${id}`;
      expect(
        await tx`select workspace_id from public.project_assignments`,
      ).toEqual([{ workspace_id: ids.workspaceB }]);
    });
  });

  it("retains SET NULL when the assigning profile is deleted", async () => {
    await withMigration(async (tx) => {
      await tx`delete from auth.users where id = ${ids.owner}`;
      expect(
        await tx`select id, assigned_by from public.project_assignments`,
      ).toEqual([{ id: ids.assignment, assigned_by: null }]);
    });
  });
});

describe("existing application data services with composite constraints", () => {
  it("creates and updates clients and projects, reassigns, archives and soft-deletes", async () => {
    await withApplicationDatabase(async (database) => {
      const client = await createAdminClient({
        name: "New client",
        email: "NEW@assignment.test",
        company: "Company",
        status: "active",
      });
      expect(client.email).toBe("new@assignment.test");
      const updatedClient = await updateAdminClient(client.id, {
        name: "Updated client",
        email: client.email,
        company: "Updated company",
        status: "active",
      });
      expect(updatedClient?.name).toBe("Updated client");
      const projectInput = {
        name: "Application project",
        clientId: client.id,
        description: "Integration project",
        status: "active" as const,
        progress: 10,
        deadline: "2027-06-01",
        paymentStatus: "partial" as const,
        budgetDollars: 1000,
        paidDollars: 200,
      };
      const project = await createAdminProject(projectInput);
      expect(project.client.id).toBe(client.id);
      expect(project.budgetCents).toBe(100000);
      expect(project.paidCents).toBe(20000);
      const reassigned = await updateAdminProject(project.id, {
        ...projectInput,
        clientId: ids.clientA,
        progress: 50,
      });
      expect(reassigned?.client.id).toBe(ids.clientA);
      expect(reassigned?.progress).toBe(50);
      expect(
        await database.execute(query`
        select client_id from public.project_assignments where project_id = ${project.id}
      `),
      ).toEqual([{ client_id: ids.clientA }]);
      expect((await archiveAdminProject(project.id))?.status).toBe("archived");
      expect((await archiveAdminClient(client.id))?.status).toBe("archived");
      expect((await deleteAdminProject(project.id))?.id).toBe(project.id);
      expect((await deleteAdminClient(ids.clientA))?.id).toBe(ids.clientA);
      const [deletedProject] = await database.execute(
        query`select deleted_at from public.projects where id = ${project.id}`,
      );
      const [deletedClient] = await database.execute(
        query`select deleted_at from public.clients where id = ${ids.clientA}`,
      );
      expect(deletedProject.deleted_at).not.toBeNull();
      expect(deletedClient.deleted_at).not.toBeNull();
      // Soft deletion must leave the assignment relationship intact.
      expect(
        await database.execute(query`
        select client_id from public.project_assignments where project_id = ${project.id}
      `),
      ).toEqual([{ client_id: ids.clientA }]);
    });
  });

  it("retains application validation for a client in another workspace", async () => {
    await withApplicationDatabase(async (database) => {
      const input = {
        name: "Rejected project",
        clientId: ids.clientB,
        description: "Invalid client",
        status: "active" as const,
        progress: 0,
        deadline: "2027-06-01",
        paymentStatus: "unpaid" as const,
        budgetDollars: 0,
        paidDollars: 0,
      };
      const before = await database.execute(
        query`select * from public.projects order by id`,
      );
      await expect(createAdminProject(input)).rejects.toThrow(
        "Client not found.",
      );
      await expect(updateAdminProject(ids.projectA, input)).rejects.toThrow(
        "Client not found.",
      );
      expect(
        await database.execute(
          query`select * from public.projects order by id`,
        ),
      ).toEqual(before);
    });
  });
});
