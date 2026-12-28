import { getServiceContext } from "./service-context.js";

export async function getAppBaseUrl() {
  const { env } = getServiceContext();
  return env.APP_URL ?? env.FRONTEND_ORIGINS[0];
}
