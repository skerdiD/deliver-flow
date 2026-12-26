import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "../../../src/db/schema.js";
import * as relations from "../../../src/db/relations.js";

// Reuse the canonical schema and migration history without opening a connection at import.
export function createDatabase(connectionString: string) {
  const client = postgres(connectionString, {
    prepare: false,
    max: 10,
    connect_timeout: 5,
  });
  return {
    db: drizzle(client, { schema: { ...schema, ...relations } }),
    close: () => client.end({ timeout: 5 }),
  };
}
export type Database = ReturnType<typeof createDatabase>["db"];
