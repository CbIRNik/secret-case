import type { Worker } from 'bullmq';
import { createQueueWorkers } from '~~/backend/lib/queue';

declare global {
  // eslint-disable-next-line no-var
  var __sbQueueWorkers: Worker[] | undefined;
}

export default defineNitroPlugin(async (nitroApp) => {
  if (globalThis.__sbQueueWorkers) {
    return;
  }

  const workers = await createQueueWorkers();
  globalThis.__sbQueueWorkers = workers;

  nitroApp.hooks.hook('close', async () => {
    await Promise.all((globalThis.__sbQueueWorkers ?? []).map((worker) => worker.close()));
    globalThis.__sbQueueWorkers = undefined;
  });
});
