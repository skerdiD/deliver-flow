import { createServerClient } from "@supabase/ssr";
import { parse, serialize } from "cookie";
import type { RequestHandler } from "express";
import type { Environment } from "../config/env.js";
import { AppError } from "../lib/app-error.js";

// All auth cookies are backend-owned. Never authorize using getSession/user metadata.
export function requireAuthentication(env: Environment): RequestHandler {
  return async (request, response, next) => {
    if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY)
      throw new AppError(
        503,
        "AUTH_UNAVAILABLE",
        "Authentication is temporarily unavailable.",
      );
    const supabase = createServerClient(
      env.SUPABASE_URL,
      env.SUPABASE_ANON_KEY,
      {
        cookies: {
          getAll() {
            return Object.entries(parse(request.headers.cookie ?? "")).flatMap(
              ([name, value]) => (value === undefined ? [] : [{ name, value }]),
            );
          },
          setAll(cookies) {
            for (const { name, value, options } of cookies) {
              response.append(
                "Set-Cookie",
                serialize(name, value, {
                  ...options,
                  path: "/",
                  httpOnly: true,
                  secure: env.NODE_ENV === "production",
                  sameSite: "lax",
                }),
              );
            }
          },
        },
      },
    );
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user)
      throw new AppError(401, "AUTH_REQUIRED", "Please sign in to continue.");
    response.locals.userId = data.user.id;
    next();
  };
}
