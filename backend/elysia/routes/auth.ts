import { Elysia } from "elysia";
import { createError } from "h3";
import { deleteCookie, getCookie, sendRedirect, setCookie } from "h3";
import { z } from "zod";
import {
  clearLocalAuthSession,
  createAdminCredentialsSession,
  createMockAuthSession,
  getAuthSessionSnapshot,
  listAuthProviders,
  registerAdminCredentials,
} from "~~/backend/lib/auth/service";
import { getBetterAuth } from "~~/backend/lib/better-auth";
import { clearSessionUserCache } from "~~/backend/lib/m1-auth";
import { requestMutationOptions, runRequestHandler } from "../lib/request-event";
import type {
  AuthProvidersResponse,
  AdminCredentialsAuthResponse,
  AuthSessionResponse,
  LogoutResponse,
} from "~~/core/contracts/api";

const allowedRoles = ["BUYER", "SELLER", "MODERATOR", "ADMIN"] as const;

const mockLoginBodySchema = z.object({
  provider: z.string().trim().min(1).max(64).optional(),
  email: z.string().trim().email().max(320).optional(),
  name: z.string().trim().min(1).max(128).optional(),
  roles: z.array(z.enum(allowedRoles)).max(4).optional(),
  fresh: z.boolean().optional(),
});

const mockLoginQuerySchema = z.object({
  provider: z.string().trim().min(1).max(64).optional(),
  role: z.enum(allowedRoles).optional(),
  returnTo: z.string().trim().max(2_000).optional(),
  fresh: z.string().trim().max(8).optional(),
});

const adminCredentialsBodySchema = z.object({
  username: z.string().trim().min(3).max(32),
  password: z.string().min(5).max(128),
  name: z.string().trim().min(1).max(128).optional(),
});

async function proxyBetterAuthLogout(context: {
  request: Request;
  set: {
    headers: Record<string, string | number>;
    status?: number | string;
  };
}) {
  const auth = await getBetterAuth();
  if (!auth) {
    return null;
  }

  const url = new URL(context.request.url);
  url.pathname = "/api/auth/sign-out";

  const response = await auth.handler(
    new Request(url, {
      method: "POST",
      headers: context.request.headers,
    }),
  );

  context.set.status = response.status;

  for (const [key, value] of response.headers.entries()) {
    context.set.headers[key] = value;
  }

  return { ok: response.ok } satisfies LogoutResponse;
}

export function authRoutes() {
  return new Elysia({ name: "auth-routes" })
    .get("/auth/sign-out", async (context) => {
      const auth = await getBetterAuth();
      if (auth) {
        return auth.handler(context.request);
      }

      return runRequestHandler(context, async (event) => {
        const token = getCookie(event, "sb_session");
        await clearSessionUserCache(event, token);
        deleteCookie(event, "sb_session", { path: "/" });

        return sendRedirect(event, "/", 302);
      });
    })
    .all("/auth/*", async (context) => {
      const auth = await getBetterAuth();
      if (!auth) {
        throw createError({ statusCode: 404, statusMessage: "Auth provider is disabled" });
      }

      return auth.handler(context.request);
    })
    .get("/v1/auth/session", (context): Promise<AuthSessionResponse> =>
      runRequestHandler(context, (event) => getAuthSessionSnapshot(event)),
    )
    .get("/v1/auth/providers", (): AuthProvidersResponse => listAuthProviders())
    .post("/v1/auth/logout", async (context): Promise<LogoutResponse> => {
      const result = await proxyBetterAuthLogout(context);
      if (result) {
        return result;
      }

      return runRequestHandler(context, (event) => clearLocalAuthSession(event), requestMutationOptions(context));
    })
    .get("/v1/auth/mock-login", (context) =>
      runRequestHandler(context, async (event) => {
        const query = mockLoginQuerySchema.parse(context.query ?? {});
        const returnTo =
          typeof query.returnTo === "string" && query.returnTo.startsWith("/")
            ? query.returnTo
            : "/";
        const result = await createMockAuthSession(event, {
          provider: query.provider,
          role: query.role,
          fresh: typeof query.fresh === "string" ? query.fresh !== "0" : true,
        });
        setCookie(event, "sb_session", result.session.token, {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          maxAge: 60 * 60 * 24 * 30,
        });

        return sendRedirect(event, returnTo, 302);
      }),
      { query: mockLoginQuerySchema },
    )
    .post("/v1/auth/mock-login", (context) =>
      runRequestHandler(context, async (event) => {
        const body = mockLoginBodySchema.parse(context.body ?? {});
        const result = await createMockAuthSession(event, {
          provider: body.provider,
          email: body.email,
          name: body.name,
          roles: body.roles,
          fresh: body.fresh,
        });
        setCookie(event, "sb_session", result.session.token, {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          maxAge: 60 * 60 * 24 * 30,
        });

        return result;
      }, requestMutationOptions(context)),
      { body: mockLoginBodySchema },
    )
    .post("/v1/auth/admin/login", (context) =>
      runRequestHandler<AdminCredentialsAuthResponse>(context, async (event) => {
        const body = adminCredentialsBodySchema.parse(context.body ?? {});
        const result = await createAdminCredentialsSession(event, body);
        setCookie(event, "sb_session", result.session.token, {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          maxAge: 60 * 60 * 24 * 30,
        });

        return {
          ok: true,
          user: result.user,
        };
      }, requestMutationOptions(context)),
      { body: adminCredentialsBodySchema },
    )
    .post("/v1/auth/admin/register", (context) =>
      runRequestHandler<AdminCredentialsAuthResponse>(context, async (event) => {
        const body = adminCredentialsBodySchema.parse(context.body ?? {});
        const result = await registerAdminCredentials(event, body);
        setCookie(event, "sb_session", result.session.token, {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          maxAge: 60 * 60 * 24 * 30,
        });

        return {
          ok: true,
          user: result.user,
        };
      }, requestMutationOptions(context)),
      { body: adminCredentialsBodySchema },
    );
}
