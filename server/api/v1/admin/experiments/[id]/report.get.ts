import { createError, getRouterParam } from 'h3';
import { listExperiments } from '~~/server/lib/admin/store';
import { requireAdminRole } from '~~/server/lib/m1-auth';

function pseudoMetric(base: string, min: number, max: number) {
  let hash = 0;
  for (let i = 0; i < base.length; i += 1) {
    hash = (hash * 31 + base.charCodeAt(i)) >>> 0;
  }

  const ratio = (hash % 1000) / 1000;
  return Math.round((min + ratio * (max - min)) * 100) / 100;
}

export default defineEventHandler(async (event) => {
  await requireAdminRole(event);
  const id = getRouterParam(event, 'id');

  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'Missing experiment id' });
  }

  const experiment = (await listExperiments(event)).find((item) => item.id === id);
  if (!experiment) {
    throw createError({ statusCode: 404, statusMessage: 'Experiment not found' });
  }

  const variants = experiment.variants.map((variant, index) => ({
    name: variant.name,
    isControl: variant.isControl,
    users: Math.round((variant.weightBp / 10000) * pseudoMetric(`${id}:${variant.name}:users`, 300, 2500)),
    conversionRate: pseudoMetric(`${id}:${variant.name}:cr`, 0.02, 0.22),
    avgRevenueBerries: pseudoMetric(`${id}:${variant.name}:arpu`, 20, 150) + index,
  }));

  return {
    experimentId: experiment.id,
    status: experiment.status,
    generatedAt: new Date().toISOString(),
    variants,
  };
});
