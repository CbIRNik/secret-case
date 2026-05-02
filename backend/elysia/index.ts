import * as Sentry from "@sentry/node";
import { createError, getCookie, getHeader, setCookie, setHeader } from "h3";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { Elysia } from "elysia";
import { consumeSlidingWindowRateLimit } from "~~/backend/lib/cache";
import { createLogger } from "~~/backend/lib/logger";
import { getCurrentUser } from "~~/backend/lib/m1-auth";
import { incrementErrorsTotal } from "~~/backend/lib/observability/metrics";
import { getRequestLogger } from "~~/backend/lib/observability/context";
import { observeResponseTime } from "~~/backend/lib/observability/metrics";
import {
  applyRequestResponse,
  finalizeRequestResponse,
  getRequestEvent,
  type RequestHandlerContext,
} from "./lib/request-event";
import { adminRoutes } from "./routes/admin";
import { authRoutes } from "./routes/auth";
import { catalogRoutes } from "./routes/catalog";
import { filesAbRoutes } from "./routes/files-ab";
import { giftNotificationRoutes } from "./routes/gifts-notifications";
import { groupDrawRoutes } from "./routes/group-draws";
import { observabilityRoutes } from "./routes/observability";
import { spinRoutes } from "./routes/spins";
import { walletPaymentRoutes } from "./routes/wallet-payments";

const oneMinuteMs = 60_000;
const minimumGlobalLimitPerMinute = 300;
const minimumMutationLimitPerMinute = 80;
const mutationMethods = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const unsafeMethods = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const csrfCookieName = "sb_csrf";
const sessionCookieName = "sb_session";

type RequestLifecycleContext = RequestHandlerContext & {
  __requestStartedAt?: number;
};

function parseOrigin(value: string | undefined) {
  if (!value) {
    return null;
  }

  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

function hasBrowserOriginHeaders(
  requestEvent: ReturnType<typeof getRequestEvent>,
) {
  return Boolean(
    getHeader(requestEvent, "origin") || getHeader(requestEvent, "referer"),
  );
}

function sameOrigin(requestEvent: ReturnType<typeof getRequestEvent>) {
  const originHeader =
    getHeader(requestEvent, "origin") ||
    getHeader(requestEvent, "referer") ||
    "";
  const requestHost = getHeader(requestEvent, "host") || "";
  const requestProtocol = (
    getHeader(requestEvent, "x-forwarded-proto") || "http"
  ).toLowerCase();
  const requestOrigin = requestHost
    ? `${requestProtocol}://${requestHost}`
    : null;
  const candidateOrigin = parseOrigin(originHeader);
  if (!candidateOrigin || !requestOrigin) {
    return true;
  }

  return candidateOrigin === requestOrigin;
}

function validCsrfPair(cookieToken: string, headerToken: string) {
  const cookie = Buffer.from(cookieToken);
  const header = Buffer.from(headerToken);
  if (cookie.length !== header.length) {
    return false;
  }

  return timingSafeEqual(cookie, header);
}

function requestPath(context: { request: Request }) {
  return new URL(context.request.url).pathname;
}

function buildApiApp() {
  const requestContext = (context: object) =>
    context as RequestLifecycleContext;

  return new Elysia({ name: "secret-set-api" })
    .onRequest(async (context) => {
      const typedContext = requestContext(context);
      const requestEvent = getRequestEvent(typedContext);
      const path = requestPath(context);
      const method = context.request.method.toUpperCase();
      const start = Date.now();
      const inboundRequestId = getHeader(requestEvent, "x-request-id");
      const requestId = inboundRequestId?.trim() || randomUUID();
      const requestLogger = createLogger({
        requestId,
        method,
        route: path,
      });

      typedContext.__requestStartedAt = start;
      requestEvent.context.requestId = requestId;
      requestEvent.context.logger = requestLogger;
      setHeader(requestEvent, "x-request-id", requestId);

      requestLogger.info({ action: "request_in" }, "request_in");

      setHeader(requestEvent, "X-Frame-Options", "DENY");
      setHeader(requestEvent, "X-Content-Type-Options", "nosniff");
      setHeader(
        requestEvent,
        "Referrer-Policy",
        "strict-origin-when-cross-origin",
      );
      setHeader(requestEvent, "X-Permitted-Cross-Domain-Policies", "none");
      setHeader(requestEvent, "Cross-Origin-Opener-Policy", "same-origin");
      setHeader(requestEvent, "Cross-Origin-Resource-Policy", "same-origin");
      setHeader(
        requestEvent,
        "Permissions-Policy",
        "camera=(), microphone=(), geolocation=()",
      );

      if (process.env.NODE_ENV === "production") {
        setHeader(
          requestEvent,
          "Strict-Transport-Security",
          "max-age=63072000; includeSubDomains; preload",
        );
      }

      setHeader(
        requestEvent,
        "Content-Security-Policy",
        [
          "default-src 'self'",
          "base-uri 'self'",
          "frame-ancestors 'none'",
          "object-src 'none'",
          "script-src 'self' 'unsafe-inline'",
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: https:",
          "font-src 'self' data:",
          "connect-src 'self'",
          "form-action 'self'",
          "upgrade-insecure-requests",
        ].join("; "),
      );

      const csrfCookie = getCookie(requestEvent, csrfCookieName);
      if (!csrfCookie) {
        setCookie(requestEvent, csrfCookieName, randomUUID(), {
          httpOnly: false,
          sameSite: "strict",
          secure: process.env.NODE_ENV === "production",
          path: "/",
        });
      }

      if (unsafeMethods.has(method) && path.startsWith("/api/")) {
        const sessionCookie = getCookie(requestEvent, sessionCookieName);
        if (sessionCookie && hasBrowserOriginHeaders(requestEvent)) {
          if (!sameOrigin(requestEvent)) {
            throw createError({
              statusCode: 403,
              statusMessage: "Cross-origin request blocked",
            });
          }

          const headerToken = getHeader(requestEvent, "x-csrf-token") || "";
          if (
            !csrfCookie ||
            !headerToken ||
            !validCsrfPair(csrfCookie, headerToken)
          ) {
            throw createError({
              statusCode: 403,
              statusMessage: "CSRF token validation failed",
            });
          }
        }
      }

      if (!path.startsWith("/api/")) {
        return;
      }

      const config = useRuntimeConfig(requestEvent);
      if (
        config.public.authProvider === "mock" &&
        path.startsWith("/api/v1/auth/mock-login")
      ) {
        return;
      }

      const configuredGlobalLimit = Number(config.mvp.globalRateLimit ?? 100);
      const configuredMutationLimit = Number(
        config.mvp.mutationRateLimit ?? 20,
      );
      const globalLimit = Math.max(
        minimumGlobalLimitPerMinute,
        Number.isFinite(configuredGlobalLimit)
          ? configuredGlobalLimit
          : minimumGlobalLimitPerMinute,
      );
      const mutationLimit = Math.max(
        minimumMutationLimitPerMinute,
        Number.isFinite(configuredMutationLimit)
          ? configuredMutationLimit
          : minimumMutationLimitPerMinute,
      );

      const forwarded = requestEvent.node.req.headers["x-forwarded-for"];
      const requestIp =
        typeof forwarded === "string" && forwarded.length > 0
          ? (forwarded.split(",")[0]?.trim() ?? "unknown")
          : (requestEvent.node.req.socket.remoteAddress ?? "unknown");

      const ipAllowed = await consumeSlidingWindowRateLimit(
        requestEvent,
        `api:ip:${requestIp}`,
        oneMinuteMs,
        globalLimit,
      );
      if (!ipAllowed) {
        throw createError({
          statusCode: 429,
          statusMessage: "Too many requests from this IP",
        });
      }

      if (!mutationMethods.has(method)) {
        return;
      }

      const user = await getCurrentUser(requestEvent);
      if (!user) {
        return;
      }

      const userAllowed = await consumeSlidingWindowRateLimit(
        requestEvent,
        `api:user:${user.id}:mutation`,
        oneMinuteMs,
        mutationLimit,
      );
      if (!userAllowed) {
        throw createError({
          statusCode: 429,
          statusMessage: "Too many mutation requests",
        });
      }
    })
    .onAfterHandle((context) => {
      const typedContext = requestContext(context);
      const requestEvent = getRequestEvent(typedContext);
      const path = requestPath(context);
      const method = context.request.method.toUpperCase();
      const startedAt = typedContext.__requestStartedAt ?? Date.now();
      const statusCode =
        typeof context.set.status === "number" ? context.set.status : undefined;
      const resolvedStatusCode =
        statusCode ?? requestEvent.node.res.statusCode ?? 200;

      applyRequestResponse(typedContext);
      finalizeRequestResponse(typedContext, statusCode);

      observeResponseTime({
        method,
        route: path,
        status: resolvedStatusCode,
        durationMs: Date.now() - startedAt,
      });

      getRequestLogger(requestEvent).info(
        {
          action: "request_out",
          statusCode: resolvedStatusCode,
          durationMs: Date.now() - startedAt,
          userId: requestEvent.context.userId ?? null,
        },
        "request_out",
      );
    })
    .onError(({ error, set, ...context }) => {
      const typedContext = {
        ...context,
        set,
      } as RequestLifecycleContext;
      const requestEvent = getRequestEvent(typedContext);
      const apiError = error as Error & {
        statusCode?: number;
        status?: number;
        statusMessage?: string;
        data?: unknown;
      };
      const statusCode = Number(apiError.statusCode ?? apiError.status ?? 500);

      set.status = statusCode;
      applyRequestResponse(typedContext);
      incrementErrorsTotal();

      try {
        const reqLogger = getRequestLogger(requestEvent);
        reqLogger.error(
          {
            action: "request_error",
            userId: requestEvent.context.userId ?? null,
            errorName: apiError.name,
            errorMessage: apiError.message,
          },
          "request_error",
        );
      } catch {
        // Logging must not shadow the original API error.
      }

      try {
        Sentry.captureException(error, {
          tags: { requestId: requestEvent.context.requestId ?? "unknown" },
          user: requestEvent.context.userId
            ? { id: requestEvent.context.userId }
            : undefined,
          extra: {
            path: requestEvent.path,
            method: requestEvent.node.req.method,
          },
        });
      } catch {
        // Sentry may be disabled in local environments.
      }

      finalizeRequestResponse(typedContext, statusCode);

      return {
        statusCode,
        statusMessage:
          apiError.statusMessage ?? apiError.message ?? "Internal Server Error",
        ...(typeof apiError.data !== "undefined"
          ? { data: apiError.data }
          : {}),
      };
    })
    .use(observabilityRoutes())
    .use(authRoutes())
    .use(walletPaymentRoutes())
    .use(catalogRoutes())
    .use(spinRoutes())
    .use(giftNotificationRoutes())
    .use(groupDrawRoutes())
    .use(adminRoutes())
    .use(filesAbRoutes());
}

export default function createApiApp() {
  return buildApiApp();
}

export type App = ReturnType<typeof buildApiApp>;
