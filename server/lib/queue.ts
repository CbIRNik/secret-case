import type { JobsOptions } from 'bullmq';
import { Queue, Worker } from 'bullmq';
import type { H3Event } from 'h3';
import { reconcileStaleTopups } from './payments/reconciliation';
import { getRedisConnectionOptions } from './redis';

const defaultJobOptions: JobsOptions = {
  removeOnComplete: 100,
  removeOnFail: 500,
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 500,
  },
};

export const queueNames = {
  groupDrawFinalization: 'group-draw-finalization',
  wbSync: 'wb-sync',
  paymentReconciliation: 'payment-reconciliation',
  eventTrackingBatch: 'event-tracking-batch',
} as const;

export type QueueName = (typeof queueNames)[keyof typeof queueNames];

const queueCache = new Map<QueueName, Queue>();

export async function getQueue(name: QueueName, event?: H3Event): Promise<Queue | null> {
  const cached = queueCache.get(name);
  if (cached) {
    return cached;
  }

  const connection = getRedisConnectionOptions(event);
  if (!connection) {
    return null;
  }

  const queue = new Queue(name, { connection, defaultJobOptions });
  queueCache.set(name, queue);
  return queue;
}

export async function enqueueJob(
  name: QueueName,
  jobName: string,
  data: Record<string, unknown>,
  options?: JobsOptions,
  event?: H3Event,
) {
  const queue = await getQueue(name, event);
  if (!queue) {
    return null;
  }
  return queue.add(jobName, data, options);
}

export async function createQueueWorkers(event?: H3Event): Promise<Worker[]> {
  const connection = getRedisConnectionOptions(event);
  if (!connection) {
    return [];
  }

  return (Object.values(queueNames) as QueueName[]).map((name) => {
    const worker = new Worker(
      name,
      async (job) => {
        if (name === queueNames.paymentReconciliation) {
          if (job.name === 'reconcile-stale-topups') {
            return reconcileStaleTopups();
          }
          return {
            queue: name,
            job: job.name,
            skipped: true,
            reason: 'unsupported_payment_reconciliation_job',
          };
        }
        return {
          queue: name,
          job: job.name,
          acceptedAt: new Date().toISOString(),
          payload: job.data,
        };
      },
      { connection },
    );

    worker.on('error', (error) => {
      console.error(`[queue:${name}] worker error`, error);
    });

    return worker;
  });
}
