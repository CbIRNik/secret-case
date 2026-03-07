import { defineEventHandler } from 'h3';
import { logger, createLogger } from '../lib/logger';
import { incCounter, observeHistogram } from '../lib/metrics';

export default defineEventHandler(async (event) => {
  const start = Date.now();
  const req = event.node.req as any;
  const path = req.url || event.req?.url || '';
  const method = req.method || event.req?.method || 'GET';
  const rid = (event.context as any)?.requestId || req.requestId;
  const lg = createLogger({ requestId: rid });
  lg.info('request:start', { method, path });

  try {
    const result = await event.node.handler?.(event);
    const duration = Date.now() - start;
    incCounter('requests_total');
    observeHistogram('response_time_ms', duration);
    lg.info('request:finish', { method, path, duration });
    return result;
  } catch (err: any) {
    const duration = Date.now() - start;
    incCounter('errors_total');
    observeHistogram('response_time_ms', duration);
    lg.error('request:error', { method, path, duration, error: err?.message || String(err) });
    throw err;
  }
});
