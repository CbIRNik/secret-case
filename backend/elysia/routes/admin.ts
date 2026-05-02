import { Elysia } from "elysia";
import { z } from "zod";
import {
  buildAdminDashboard,
  getAdminConfigSnapshot,
  listAdminAntiFraudSummary,
  listFilteredAdminAuditLogs,
  patchAdminConfig,
  resetAdminConfigKey,
} from "~~/backend/lib/admin/overview";
import {
  buildAdminExperimentReport,
  createAdminExperiment,
  listAdminExperiments,
  updateAdminExperiment,
} from "~~/backend/lib/admin/experiments";
import { blockAdminUser, listAdminUsers, patchAdminUser } from "~~/backend/lib/admin/users";
import { requireAdminRole, requireAnyRole } from "~~/backend/lib/m1-auth";
import { idSchema, plainTextSchema } from "~~/backend/lib/validation";
import type {
  AdminAntiFraudSignalsResponse,
  AdminAuditResponse,
  AdminConfigResponse,
  AdminDashboardResponse,
  AdminExperimentReportResponse,
  AdminExperimentResponse,
  AdminExperimentsResponse,
  AdminUserBlockResponse,
  AdminUserDto,
  AdminUserPatchResponse,
  OkResponse,
} from "~~/core/contracts/api";
import { requestMutationOptions, runRequestHandler } from "../lib/request-event";

const adminConfigKeyParamsSchema = z.object({
  key: z.string().trim().min(1).max(128),
});

const adminConfigPatchBodySchema = z.object({
  patch: z
    .record(z.string(), z.unknown())
    .refine((value) => Object.keys(value).length > 0, "patch object is required"),
});

const adminAuditQuerySchema = z.object({
  action: z.string().trim().optional(),
  entity: z.string().trim().optional(),
  search: z.string().trim().optional(),
});

const adminExperimentsQuerySchema = z.object({
  search: z.string().trim().optional(),
  status: z.string().trim().optional(),
});

const adminExperimentVariantSchema = z.object({
  name: plainTextSchema,
  value: z.union([z.string(), z.number(), z.boolean()]),
  weightBp: z.coerce.number().int().min(1).max(10_000),
  isControl: z.boolean(),
});

const adminExperimentCreateBodySchema = z.object({
  key: z.string().trim().min(1).max(128).regex(/^[a-zA-Z0-9:_-]+$/),
  name: plainTextSchema,
  description: z.string().trim().max(1_000).optional(),
  flagKey: z.string().trim().min(1).max(128).regex(/^[a-zA-Z0-9:_-]+$/),
  trafficBp: z.coerce.number().int().min(1).max(10_000).optional(),
  variants: z.array(adminExperimentVariantSchema).min(2).max(10),
});

const adminExperimentParamsSchema = z.object({
  id: idSchema,
});

const adminExperimentActionBodySchema = z.object({
  action: z.enum(["start", "pause", "resume", "close"]),
});

const adminAntiFraudSignalsQuerySchema = z.object({
  limit: z.coerce.number().int().min(10).max(200).optional(),
});

const adminUsersPatchBodySchema = z.object({
  userId: idSchema,
  status: z.enum(["ACTIVE", "BLOCKED"]).optional(),
  roles: z.array(z.enum(["BUYER", "SELLER", "MODERATOR", "ADMIN"])).max(4).optional(),
});

const adminUserParamsSchema = z.object({
  id: idSchema,
});

export function adminRoutes() {
  return new Elysia({ name: "admin-routes" })
    .get(
      "/v1/admin/dashboard",
      (context) =>
        runRequestHandler<AdminDashboardResponse>(context, async (event) => {
          await requireAdminRole(event);
          return buildAdminDashboard(event);
        }),
    )
    .get(
      "/v1/admin/config",
      (context) =>
        runRequestHandler<AdminConfigResponse>(context, async (event) => {
          await requireAdminRole(event);
          return { config: await getAdminConfigSnapshot(event) };
        }),
    )
    .patch(
      "/v1/admin/config",
      (context) =>
        runRequestHandler<AdminConfigResponse>(context, async (event) => {
          const actor = await requireAdminRole(event);
          const body = adminConfigPatchBodySchema.parse(context.body ?? {});
          return patchAdminConfig(event, actor, body.patch);
        }, requestMutationOptions(context)),
      { body: adminConfigPatchBodySchema },
    )
    .delete(
      "/v1/admin/config/:key",
      (context) =>
        runRequestHandler<OkResponse>(context, async (event) => {
          const actor = await requireAdminRole(event);
          const params = adminConfigKeyParamsSchema.parse(context.params ?? {});
          return resetAdminConfigKey(event, actor, params.key);
        }, requestMutationOptions(context, context.params)),
      { params: adminConfigKeyParamsSchema },
    )
    .get(
      "/v1/admin/audit",
      (context) =>
        runRequestHandler<AdminAuditResponse>(context, async (event) => {
          await requireAdminRole(event);
          const query = adminAuditQuerySchema.parse(context.query ?? {});
          return listFilteredAdminAuditLogs(event, query);
        }),
      { query: adminAuditQuerySchema },
    )
    .get(
      "/v1/admin/experiments",
      (context) =>
        runRequestHandler<AdminExperimentsResponse>(context, async (event) => {
          const actor = await requireAdminRole(event);
          const query = adminExperimentsQuerySchema.parse(context.query ?? {});
          return listAdminExperiments(event, actor, query);
        }),
      { query: adminExperimentsQuerySchema },
    )
    .post(
      "/v1/admin/experiments",
      (context) =>
        runRequestHandler<AdminExperimentResponse>(context, async (event) => {
          const actor = await requireAdminRole(event);
          const body = adminExperimentCreateBodySchema.parse(context.body ?? {});
          const experiment = await createAdminExperiment(event, actor, {
            key: body.key,
            name: body.name,
            description: body.description,
            flagKey: body.flagKey,
            trafficBp: body.trafficBp ?? 10_000,
            variants: body.variants,
          });

          return { experiment };
        }, requestMutationOptions(context)),
      { body: adminExperimentCreateBodySchema },
    )
    .post(
      "/v1/admin/experiments/:id/action",
      (context) =>
        runRequestHandler<AdminExperimentResponse>(context, async (event) => {
          const actor = await requireAdminRole(event);
          const params = adminExperimentParamsSchema.parse(context.params ?? {});
          const body = adminExperimentActionBodySchema.parse(context.body ?? {});
          const experiment = await updateAdminExperiment(event, actor, {
            id: params.id,
            action: body.action,
          });

          return { experiment };
        }, requestMutationOptions(context, context.params)),
      {
        params: adminExperimentParamsSchema,
        body: adminExperimentActionBodySchema,
      },
    )
    .get(
      "/v1/admin/experiments/:id/report",
      (context) =>
        runRequestHandler<AdminExperimentReportResponse>(context, async (event) => {
          const actor = await requireAdminRole(event);
          const params = adminExperimentParamsSchema.parse(context.params ?? {});
          return buildAdminExperimentReport(event, actor, params.id);
        }),
      { params: adminExperimentParamsSchema },
    )
    .get(
      "/v1/admin/anti-fraud/signals",
      (context) =>
        runRequestHandler<AdminAntiFraudSignalsResponse>(context, async (event) => {
          await requireAnyRole(event, ["ADMIN"]);
          const query = adminAntiFraudSignalsQuerySchema.parse(context.query ?? {});
          return listAdminAntiFraudSummary(event, query);
        }),
      { query: adminAntiFraudSignalsQuerySchema },
    )
    .get(
      "/v1/admin/users",
      (context) =>
        runRequestHandler<AdminUserDto[]>(context, async (event) => {
          await requireAnyRole(event, ["ADMIN"]);
          return listAdminUsers(event);
        }),
    )
    .patch(
      "/v1/admin/users",
      (context) =>
        runRequestHandler<AdminUserPatchResponse>(context, async (event) => {
          const actor = await requireAdminRole(event);
          const body = adminUsersPatchBodySchema.parse(context.body ?? {});
          return patchAdminUser(event, actor, body);
        }, requestMutationOptions(context)),
      { body: adminUsersPatchBodySchema },
    )
    .post(
      "/v1/admin/users/:id/block",
      (context) =>
        runRequestHandler<AdminUserBlockResponse>(context, async (event) => {
          const actor = await requireAdminRole(event);
          const params = adminUserParamsSchema.parse(context.params ?? {});
          return blockAdminUser(event, actor, params.id);
        }, requestMutationOptions(context, context.params)),
      { params: adminUserParamsSchema },
    );
}
