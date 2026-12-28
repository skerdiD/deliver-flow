import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../../shared/src/domain/types/database.js";
import { getServiceContext } from "./service-context.js";
import { AppError } from "./app-error.js";

export function createSupabaseAdminClient() {
  const { env } = getServiceContext();
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY)
    throw new AppError(
      503,
      "SERVICE_UNAVAILABLE",
      "This service is temporarily unavailable.",
    );
  return createClient<Database>(
    env.SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: { autoRefreshToken: false, persistSession: false },
    },
  );
}
export function createSupabaseServerClient() {
  return getServiceContext().session();
}
