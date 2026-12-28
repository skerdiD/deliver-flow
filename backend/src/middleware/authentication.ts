import { createServerClient } from "@supabase/ssr";
import { parse, serialize } from "cookie";
import type { Request, Response, RequestHandler } from "express";
import type { Environment } from "../config/env.js";
import { AppError } from "../lib/app-error.js";

// All auth cookies are backend-owned. Never authorize using getSession/user metadata.
export function requireAuthentication(env: Environment): RequestHandler {
  return async (request, response, next) => {
    const supabase = createSessionClient(env, request, response);
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user)
      throw new AppError(401, "AUTH_REQUIRED", "Please sign in to continue.");
    response.locals.userId = data.user.id;
    next();
  };
}

export function createSessionClient(
  env: Environment,
  request: Request,
  response: Response,
) {
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY)
    throw new AppError(
      503,
      "AUTH_UNAVAILABLE",
      "Authentication is temporarily unavailable.",
    );
  const values = new Map(
    Object.entries(parse(request.headers.cookie ?? "")).flatMap(
      ([name, value]) => (value === undefined ? [] : [[name, value] as const]),
    ),
  );
  // Convert valid legacy cookie names to backend-only cookies on the first API
  // request, even when the token is too fresh to trigger an Auth refresh.
  for (const [name, value] of values) {
    if (/^sb-[a-zA-Z0-9_-]+-auth-token(?:\.\d+)?$/.test(name)) {
      response.append(
        "Set-Cookie",
        serialize(name, value, {
          path: "/",
          httpOnly: true,
          secure: env.NODE_ENV === "production",
          sameSite: "lax",
          maxAge: 400 * 24 * 60 * 60,
        }),
      );
    }
  }
  return createServerClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return Array.from(values, ([name, value]) => ({ name, value }));
      },
      setAll(cookies) {
        for (const { name, value, options } of cookies) {
          values.set(name, value);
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
  });
}

export function clearSessionCookies(
  env: Environment,
  request: Request,
  response: Response,
) {
  for (const name of Object.keys(parse(request.headers.cookie ?? ""))) {
    if (/^sb-[a-zA-Z0-9_-]+-auth-token(?:\.\d+)?$/.test(name))
      response.append(
        "Set-Cookie",
        serialize(name, "", {
          path: "/",
          httpOnly: true,
          secure: env.NODE_ENV === "production",
          sameSite: "lax",
          maxAge: 0,
        }),
      );
  }
}
