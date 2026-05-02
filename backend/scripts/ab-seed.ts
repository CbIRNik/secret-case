import { AB_EVENT_TYPES, AB_FLAGS, AB_METRIC_DEFINITIONS } from '../lib/ab/constants';
import { AB_ACTOR_ROLES_HEADER, AB_ACTOR_USER_ID_HEADER } from '../lib/ab/headers';

const baseUrl = (process.env.AB_PLATFORM_BASE_URL || '').replace(/\/$/, '');
if (!baseUrl) {
  console.error('AB_PLATFORM_BASE_URL is required');
  process.exit(1);
}

const actorUserId = process.env.AB_ACTOR_USER_ID || 'seed-admin';
const actorRoles = process.env.AB_ACTOR_ROLES || 'ADMIN,EXPERIMENTER';

async function call(path: string, body: unknown) {
  const response = await fetch(`${baseUrl}/${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      [AB_ACTOR_USER_ID_HEADER]: actorUserId,
      [AB_ACTOR_ROLES_HEADER]: actorRoles,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`${path}: ${response.status} ${message}`);
  }

  return response.json().catch(() => ({}));
}

async function run() {
  for (const flag of AB_FLAGS) {
    try {
      await call('ab.experiment_registry.v1.FlagsService/CreateFlag', flag);
      console.log(`flag upserted: ${flag.key}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`flag skipped: ${flag.key} (${message})`);
    }
  }

  for (const eventType of AB_EVENT_TYPES) {
    try {
      await call('events.v1.EventsService/UpsertEventType', eventType);
      console.log(`event type upserted: ${eventType.key}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`event type skipped: ${eventType.key} (${message})`);
    }
  }

  for (const metric of AB_METRIC_DEFINITIONS) {
    try {
      await call('metrics.v1.MetricsService/UpsertMetricDefinition', metric);
      console.log(`metric upserted: ${metric.key}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`metric skipped: ${metric.key} (${message})`);
    }
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
