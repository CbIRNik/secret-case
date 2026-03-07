import { defineEventHandler } from 'h3';
import { createLogger } from '~~/server/lib/logger';
import { observeResponseTime } from '~~/server/lib/observability/metrics';

export default defineEventHandler((event) => {
  const start = Date.now();
  const method = event.node.req.method || 'GET';
  const route = event.path || '/';
  const requestId = event.context.requestId;
  const requestLogger = createLogger({
    requestId,
    method,
    route,
  });

  event.context.logger = requestLogger;
  requestLogger.info({ action: 'request_in' }, 'request_in');

  event.node.res.on('finish', () => {
    const statusCode = event.node.res.statusCode || 200;
    const durationMs = Date.now() - start;

    observeResponseTime({
      method,
      route,
      status: statusCode,
      durationMs,
    });

    requestLogger.info(
      {
        action: 'request_out',
        statusCode,
        durationMs,
        userId: event.context.userId ?? null,
      },
      'request_out',
    );
  });
});
