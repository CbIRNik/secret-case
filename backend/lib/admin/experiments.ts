import { createError, type H3Event } from 'h3';
import type { User } from '~~/backend/lib/m1-types';
import {
  buildPlatformAdminExperimentReport,
  createPlatformAdminExperiment,
  listPlatformAdminExperiments,
  updatePlatformAdminExperimentStatus,
} from '~~/backend/lib/ab/admin-experiments';
import { isAbPlatformEnabled } from '~~/backend/lib/ab/runtime';
import {
  createExperiment as createLocalExperiment,
  listExperiments as listLocalExperiments,
  updateExperimentStatus as updateLocalExperimentStatus,
  appendAuditLog,
} from '~~/backend/lib/admin/store';
import type {
  AdminExperimentDto,
  AdminExperimentReportResponse,
} from '~~/core/contracts/api';

const ACTION_TO_STATUS = {
  start: 'RUNNING',
  pause: 'PAUSED',
  resume: 'RUNNING',
  close: 'CLOSED',
} as const;

function pseudoMetric(base: string, min: number, max: number) {
  let hash = 0;
  for (let index = 0; index < base.length; index += 1) {
    hash = (hash * 31 + base.charCodeAt(index)) >>> 0;
  }

  const ratio = (hash % 1000) / 1000;
  return Math.round((min + ratio * (max - min)) * 100) / 100;
}

function filterAndSortExperiments(
  experiments: AdminExperimentDto[],
  filters: {
    search?: string;
    status?: string;
  },
) {
  const status = (filters.status ?? '').trim().toUpperCase();
  const search = (filters.search ?? '').trim().toLowerCase();
  const items = experiments
    .filter((experiment) => (status ? experiment.status === status : true))
    .filter((experiment) =>
      search
        ? `${experiment.key} ${experiment.name} ${experiment.flagKey} ${experiment.description ?? ''}`
            .toLowerCase()
            .includes(search)
        : true,
    )
    .sort(
      (left, right) =>
        new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
    );

  return {
    items,
    total: items.length,
  };
}

export async function listAdminExperiments(
  event: H3Event,
  actor: User,
  filters: {
    search?: string;
    status?: string;
  },
) {
  const experiments = isAbPlatformEnabled(event)
    ? await listPlatformAdminExperiments(actor)
    : await listLocalExperiments(event);

  return filterAndSortExperiments(experiments, filters);
}

export async function createAdminExperiment(
  event: H3Event,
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
  const totalWeight = input.variants.reduce((sum, variant) => sum + variant.weightBp, 0);
  if (totalWeight !== 10_000) {
    throw createError({
      statusCode: 422,
      statusMessage: 'variants total weight must equal 10000',
    });
  }

  const experiment = await (isAbPlatformEnabled(event)
    ? createPlatformAdminExperiment(actor, input)
    : createLocalExperiment(event, input));

  await appendAuditLog(event, {
    actorUserId: actor.id,
    action: 'EXPERIMENT_CREATED',
    entity: 'EXPERIMENT',
    entityId: experiment.id,
    details: {
      key: experiment.key,
      flagKey: experiment.flagKey,
      trafficBp: experiment.trafficBp,
    },
  });

  return experiment;
}

export async function updateAdminExperiment(
  event: H3Event,
  actor: User,
  input: {
    id: string;
    action: 'start' | 'pause' | 'resume' | 'close';
  },
) {
  const experiment = await (isAbPlatformEnabled(event)
    ? updatePlatformAdminExperimentStatus(actor, input)
    : updateLocalExperimentStatus(event, input.id, ACTION_TO_STATUS[input.action]));

  if (!experiment) {
    throw createError({ statusCode: 404, statusMessage: 'Experiment not found' });
  }

  await appendAuditLog(event, {
    actorUserId: actor.id,
    action: `EXPERIMENT_${input.action.toUpperCase()}`,
    entity: 'EXPERIMENT',
    entityId: input.id,
    details: { status: experiment.status },
  });

  return experiment;
}

export async function buildAdminExperimentReport(
  event: H3Event,
  actor: User,
  experimentId: string,
): Promise<AdminExperimentReportResponse> {
  if (isAbPlatformEnabled(event)) {
    const report = await buildPlatformAdminExperimentReport(actor, experimentId);
    if (!report) {
      throw createError({ statusCode: 404, statusMessage: 'Experiment not found' });
    }

    return report;
  }

  const experiment = (await listLocalExperiments(event)).find((item) => item.id === experimentId);
  if (!experiment) {
    throw createError({ statusCode: 404, statusMessage: 'Experiment not found' });
  }

  return {
    experimentId: experiment.id,
    status: experiment.status,
    generatedAt: new Date().toISOString(),
    variants: experiment.variants.map((variant, index) => ({
      name: variant.name,
      isControl: variant.isControl,
      users: Math.round(
        (variant.weightBp / 10_000) * pseudoMetric(`${experimentId}:${variant.name}:users`, 300, 2_500),
      ),
      conversionRate: pseudoMetric(`${experimentId}:${variant.name}:cr`, 0.02, 0.22),
      avgRevenueBerries: pseudoMetric(`${experimentId}:${variant.name}:arpu`, 20, 150) + index,
    })),
  };
}
