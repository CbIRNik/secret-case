import { afterEach, describe, expect, it, vi } from "vitest";
import { adminApi, ApiError, isApiError } from "~~/apps/admin/src/lib/api";

const originalFetch = globalThis.fetch;

describe("admin api client", () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("maps network failures to ApiError", async () => {
    globalThis.fetch = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }) as typeof fetch;

    const result = adminApi.dashboard();
    await expect(result).rejects.toMatchObject({
      name: "ApiError",
      code: "network",
      path: "/api/v1/admin/dashboard",
    });
  });

  it("keeps HTTP status on failed API responses", async () => {
    globalThis.fetch = vi.fn(async () => new Response("Unauthorized", { status: 401 })) as typeof fetch;

    try {
      await adminApi.dashboard();
      expect.fail("Expected adminApi.dashboard to reject");
    } catch (error) {
      expect(isApiError(error)).toBe(true);
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(401);
      expect((error as ApiError).code).toBe("http");
    }
  });

  it("flags redirected non-json responses as invalid-response", async () => {
    const response = {
      ok: true,
      status: 200,
      statusText: "OK",
      redirected: true,
      headers: new Headers({ "content-type": "text/html" }),
      text: async () => "<html>login</html>",
      json: async () => ({ ok: true }),
    } as unknown as Response;
    globalThis.fetch = vi.fn(async () => response) as typeof fetch;

    await expect(adminApi.dashboard()).rejects.toMatchObject({
      name: "ApiError",
      code: "invalid-response",
      status: 200,
      redirected: true,
    });
  });
});
