import { AsyncLocalStorage } from "node:async_hooks";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Environment } from "../config/env.js";
import type { Database } from "../db/index.js";
import { AppError } from "./app-error.js";

export type Db = Database;
export type ServiceContext = {
  env: Environment;
  database: () => Database;
  session: () => SupabaseClient;
  memo: Map<object, { args: readonly unknown[]; value: unknown }[]>;
};

// Shared by nested services, never by different requests. No Express objects or
// process-wide identity cache enter the service layer.
const contexts = new AsyncLocalStorage<ServiceContext>();
export function runWithServiceContext<T>(
  context: ServiceContext,
  work: () => T,
): T {
  return contexts.run(context, work);
}
export function getServiceContext(): ServiceContext {
  const context = contexts.getStore();
  if (!context)
    throw new AppError(500, "INTERNAL_ERROR", "Request context unavailable.");
  return context;
}
export function getDatabase(): Database {
  return getServiceContext().database();
}
export function requestMemo<Args extends readonly unknown[], Result>(
  fn: (...args: Args) => Result,
): (...args: Args) => Result {
  return (...args) => {
    const memo = getServiceContext().memo;
    const entries = memo.get(fn) ?? [];
    const entry = entries.find(
      (item) =>
        item.args.length === args.length &&
        item.args.every((arg, index) => Object.is(arg, args[index])),
    );
    // Only this function writes its own Result values under its function key.
    if (entry) return entry.value as Result;
    const value = fn(...args);
    entries.push({ args, value });
    memo.set(fn, entries);
    return value;
  };
}
