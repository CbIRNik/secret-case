import { Elysia } from "elysia";
import { createError } from "h3";
import type { H3Event } from "h3";
import { requestMutationOptions, runRequestHandler, trailingPath } from "../lib/request-event";
import { relayAbRequest } from "~~/backend/lib/ab/relay";
import {
  getAbFlagsResponse,
  parseAbFlagKeys,
  readLocalStorageFile,
  uploadSellerImageFile,
} from "~~/backend/lib/files/service";
import { requireSellerRole } from "~~/backend/lib/m1-auth";
import type { AbFlagsResponse, UploadedImageDto } from "~~/core/contracts/api";
import { z } from "zod";

const FILE_PREFIX = "/api/v1/files/";
const AB_PREFIX = "/api/ab/";
const AB_V1_PREFIX = "/api/v1/ab/";
const fileKeyParamsSchema = z.object({
  key: z.string().trim().min(1).max(2_000),
});
const abFlagsQuerySchema = z.object({
  keys: z.union([
    z.string().trim().min(1),
    z.array(z.string().trim().min(1)).min(1),
  ]),
});

export function filesAbRoutes() {
  return new Elysia({ name: "files-ab-routes" })
    .post("/v1/files/upload", async (context): Promise<{ file: UploadedImageDto }> => {
      const event = await runRequestHandler<H3Event>(
        context,
        async (compatEvent) => {
          await requireSellerRole(compatEvent);
          return compatEvent;
        },
      );
      const file = (context.body as Record<string, unknown> | undefined)?.file;
      if (!(file instanceof File)) {
        throw createError({ statusCode: 400, statusMessage: "file field is required" });
      }

      return uploadSellerImageFile(event, file);
    })
    .all("/v1/files/*", async (context) => {
      const keyParam = trailingPath(context.request, FILE_PREFIX);
      const params = fileKeyParamsSchema.parse({ key: keyParam });
      return runRequestHandler(context, async (event) => {
        const result = await readLocalStorageFile(event, params.key);
        context.set.headers["content-type"] = result.contentType;
        context.set.headers["cache-control"] = "public, max-age=300";
        return result.content;
      });
    })
    .get("/v1/ab/flags", (context): Promise<AbFlagsResponse> =>
      runRequestHandler(context, async (event) => {
        const query = abFlagsQuerySchema.parse(context.query ?? {});
        return getAbFlagsResponse(event, parseAbFlagKeys(query.keys));
      }),
      { query: abFlagsQuerySchema },
    )
    .all("/ab/*", (context) =>
      runRequestHandler(context, (event) => relayAbRequest(event, { pathPrefix: "/api/ab" }), {
        params: { path: trailingPath(context.request, AB_PREFIX) },
        body: context.body,
      }),
    )
    .all("/v1/ab/*", (context) =>
      runRequestHandler(context, (event) => relayAbRequest(event, { pathPrefix: "/api/v1/ab" }), {
        params: { path: trailingPath(context.request, AB_V1_PREFIX) },
        body: context.body,
      }),
    );
}
