import { createError } from "h3";
import type { User } from "~~/backend/lib/m1-types";
import { ABTestService } from "~~/core/services/ABTestService";
import type {
  AdminExperimentDto,
  AdminExperimentReportResponse,
  AdminExperimentStatus,
} from "~~/core/contracts/api";
import { ABPlatformApi } from "~~/integrations/ab-platform";
import { AB_EXPOSURE_EVENT_BY_FLAG } from "./constants";

type PlatformExperimentVariant = NonNullable<
  Awaited<ReturnType<ABTestService["listExperiments"]>>[number]["variants"]
>[number];

type PlatformExperiment = Awaited<ReturnType<ABTestService["listExperiments"]>>[number];
type PlatformExperimentReport = Awaited<ReturnType<ABTestService["buildReport"]>>;

const PRIMARY_EVENT_BY_FLAG: Record<string, string> = {
  group_draw_underfill_action: "group_draw_joined",
  promo_badge_variant: "promo_applied",
  show_price_breakdown: "wallet_topup",
  spin_animation_variant: "spin_completed",
  spin_cta_variant: "spin_completed",
};

const PRIMARY_METRIC_BY_FLAG: Record<string, string | undefined> = {
  group_draw_underfill_action: undefined,
  promo_badge_variant: "promo_apply_rate",
  show_price_breakdown: "wallet_topup_unique_users",
  spin_animation_variant: "spin_completed_count",
  spin_cta_variant: "spin_completed_count",
};

function createAdminAbService(actor: User) {
  const service = new ABTestService(new ABPlatformApi("/api/ab"));
  service.setActor(actor.id, ["ADMIN"]);
  return service;
}

async function bindPrimaryMetricIfSupported(
  service: ABTestService,
  experimentKey: string,
  flagKey: string,
) {
  const metricKey = PRIMARY_METRIC_BY_FLAG[flagKey];
  if (!metricKey) {
    return;
  }

  try {
    await service.bindMetricToExperiment({
      experimentKey,
      metricKey,
      role: "EXPERIMENT_METRIC_ROLE_PRIMARY",
    });
  } catch {
    // Keep experiment creation/reporting resilient if metric bootstrap lags behind.
  }
}

function normalizeStatus(status: string | undefined): AdminExperimentStatus {
  const normalized = String(status ?? "")
    .replace(/^EXPERIMENT_STATUS_/, "")
    .toUpperCase();

  if (
    normalized === "DRAFT"
    || normalized === "RUNNING"
    || normalized === "PAUSED"
    || normalized === "CLOSED"
  ) {
    return normalized;
  }

  return "DRAFT";
}

function normalizeFlagValue(value: PlatformExperimentVariant["value"]) {
  if (typeof value?.b === "boolean") {
    return value.b;
  }
  if (typeof value?.n === "number") {
    return value.n;
  }
  if (typeof value?.s === "string") {
    return value.s;
  }
  return "";
}

function toIsoString(value: string | undefined, fallback: string) {
  return typeof value === "string" && value.length > 0 ? value : fallback;
}

function toFlagValue(value: string | number | boolean) {
  if (typeof value === "boolean") {
    return { b: value };
  }
  if (typeof value === "number") {
    return { n: value };
  }
  return { s: value };
}

function getExperimentReportWindow(experiment: PlatformExperiment) {
  const from = toIsoString(experiment.created_at, new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString());
  const to = new Date().toISOString();
  return { from, to };
}

function extractPrimaryMetricValue(
  report: PlatformExperimentReport,
  variantId: string,
  metricKey?: string,
) {
  if (!metricKey) {
    return null;
  }

  return report.values.find((item) =>
    item.variant_key === variantId
    && item.metric_key === metricKey
    && String(item.role ?? "").includes("PRIMARY"),
  ) ?? null;
}

function mapPlatformExperiment(experiment: PlatformExperiment): AdminExperimentDto {
  const fallbackTimestamp = new Date().toISOString();

  return {
    id: experiment.id,
    key: experiment.experiment_key,
    name: experiment.name,
    description: experiment.description,
    flagKey: experiment.flag_key,
    trafficBp: experiment.traffic_bp ?? 10_000,
    status: normalizeStatus(experiment.status),
    variants: (experiment.variants ?? []).map((variant) => ({
      name: variant.name,
      value: normalizeFlagValue(variant.value),
      weightBp: variant.weight_bp,
      isControl: variant.is_control,
    })),
    createdAt: toIsoString(experiment.created_at, fallbackTimestamp),
    updatedAt: toIsoString(experiment.updated_at, fallbackTimestamp),
  };
}

async function listRawPlatformExperiments(actor: User, flagKey?: string) {
  const service = createAdminAbService(actor);
  return service.listExperiments(flagKey);
}

export async function listPlatformAdminExperiments(actor: User) {
  const experiments = await listRawPlatformExperiments(actor);
  return experiments.map(mapPlatformExperiment);
}

export async function createPlatformAdminExperiment(
  actor: User,
  input: {
    key: string;
    name: string;
    description?: string;
    flagKey: string;
    trafficBp: number;
    variants: Array<{
      name: string;
      value: string | number | boolean;
      weightBp: number;
      isControl: boolean;
    }>;
  },
) {
  const service = createAdminAbService(actor);
  await service.createExperiment({
    experiment_key: input.key,
    flag_key: input.flagKey,
    name: input.name,
    description: input.description,
    traffic_bp: input.trafficBp,
    salt: crypto.randomUUID(),
    variants: input.variants.map((variant) => ({
      name: variant.name,
      value: toFlagValue(variant.value),
      weight_bp: variant.weightBp,
      is_control: variant.isControl,
    })),
  });
  await bindPrimaryMetricIfSupported(service, input.key, input.flagKey);

  const created = (await listRawPlatformExperiments(actor, input.flagKey))
    .find((experiment) => experiment.experiment_key === input.key);

  if (!created) {
    throw createError({
      statusCode: 502,
      statusMessage: "AB platform did not return created experiment",
    });
  }

  return mapPlatformExperiment(created);
}

export async function updatePlatformAdminExperimentStatus(
  actor: User,
  input: {
    id: string;
    action: "start" | "pause" | "resume" | "close";
  },
) {
  const service = createAdminAbService(actor);

  if (input.action === "start") {
    await service.startExperiment(input.id);
  } else if (input.action === "pause") {
    await service.pauseExperiment(input.id);
  } else if (input.action === "resume") {
    await service.resumeExperiment(input.id);
  } else {
    await service.closeExperiment(input.id);
  }

  const updated = (await listRawPlatformExperiments(actor))
    .find((experiment) => experiment.id === input.id);

  return updated ? mapPlatformExperiment(updated) : null;
}

export async function buildPlatformAdminExperimentReport(
  actor: User,
  experimentId: string,
): Promise<AdminExperimentReportResponse | null> {
  const service = createAdminAbService(actor);
  const experiment = (await listRawPlatformExperiments(actor))
    .find((item) => item.id === experimentId);

  if (!experiment) {
    return null;
  }

  const exposureEventKey = AB_EXPOSURE_EVENT_BY_FLAG[
    experiment.flag_key as keyof typeof AB_EXPOSURE_EVENT_BY_FLAG
  ];
  const primaryEventKey = PRIMARY_EVENT_BY_FLAG[experiment.flag_key];
  const primaryMetricKey = PRIMARY_METRIC_BY_FLAG[experiment.flag_key];
  const { from, to } = getExperimentReportWindow(experiment);

  let report: PlatformExperimentReport | null = null;
  if (primaryMetricKey) {
    try {
      await service.recomputeMetrics({
        experimentKey: experiment.experiment_key,
        from,
        to,
      });
      report = await service.buildReport({
        experimentKey: experiment.experiment_key,
        from,
        to,
      });
    } catch {
      report = null;
    }
  }

  const variants = await Promise.all((experiment.variants ?? []).map(async (variant) => {
    const [exposureMetrics, primaryMetrics] = await Promise.all([
      exposureEventKey
        ? service.getEventsMetrics({
            experimentKey: experiment.experiment_key,
            variantKey: variant.id,
            eventTypeKey: exposureEventKey,
          })
        : Promise.resolve({ items: [], pending_events: 0 }),
      primaryEventKey
        ? service.getEventsMetrics({
            experimentKey: experiment.experiment_key,
            variantKey: variant.id,
            eventTypeKey: primaryEventKey,
          })
        : Promise.resolve({ items: [], pending_events: 0 }),
    ]);

    const exposureRow = exposureMetrics.items[0];
    const primaryRow = primaryMetrics.items[0];
    const users = Number(exposureRow?.unique_users ?? 0);
    const reportValue = extractPrimaryMetricValue(report ?? { values: [], trend: [] }, variant.id, primaryMetricKey);
    const goals = Number(reportValue?.numerator ?? primaryRow?.unique_users ?? primaryRow?.events ?? 0);
    const conversionRate = Number(
      reportValue?.value
      ?? (users > 0 ? goals / users : 0),
    );

    return {
      name: variant.name,
      isControl: variant.is_control,
      users,
      conversionRate,
      avgRevenueBerries: 0,
    };
  }));

  return {
    experimentId: experiment.id,
    status: normalizeStatus(experiment.status),
    generatedAt: new Date().toISOString(),
    variants,
  };
}
