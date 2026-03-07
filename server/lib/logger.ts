import fs from 'fs';

export type LogLevel = 'info' | 'warn' | 'error' | 'debug';

function nowIso() {
  return new Date().toISOString();
}

function safeStringify(v: any) {
  try {
    return JSON.stringify(v);
  } catch (e) {
    return `"<unserializable>"`;
  }
}

export function createLogger(bind: { requestId?: string; userId?: string } = {}) {
  function log(level: LogLevel, msg: string, meta?: any) {
    const payload: any = {
      ts: nowIso(),
      level,
      message: msg,
    };
    if (bind.requestId) payload.requestId = bind.requestId;
    if (bind.userId) payload.userId = bind.userId;
    if (meta) payload.meta = meta;
    // Write to stdout as single-line JSON
    try {
      // eslint-disable-next-line no-console
      console.log(typeof payload === 'string' ? payload : JSON.stringify(payload));
    } catch (e) {
      // best-effort
      // eslint-disable-next-line no-console
      console.log(msg, meta);
    }
  }

  return {
    info: (msg: string, meta?: any) => log('info', msg, meta),
    warn: (msg: string, meta?: any) => log('warn', msg, meta),
    error: (msg: string, meta?: any) => log('error', msg, meta),
    debug: (msg: string, meta?: any) => log('debug', msg, meta),
    // helper to create child logger
    child: (more: { requestId?: string; userId?: string } = {}) =>
      createLogger({ requestId: more.requestId || bind.requestId, userId: more.userId || bind.userId }),
  };
}

// default global logger
export const logger = createLogger();
