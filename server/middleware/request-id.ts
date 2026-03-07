import { defineEventHandler, setResponseHeader } from 'h3';

function genUUID() {
  if (typeof (globalThis as any).crypto?.randomUUID === 'function') return (globalThis as any).crypto.randomUUID();
  // fallback simple uuidv4
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export default defineEventHandler((event) => {
  const req = event.node.req as any;
  const res = event.node.res as any;
  const incoming = (req.headers && (req.headers['x-request-id'] || req.headers['x_request_id'])) || undefined;
  const rid = incoming || genUUID();
  // expose to later handlers
  (event.context as any).requestId = rid;
  req.requestId = rid;
  try {
    setResponseHeader(event, 'x-request-id', rid);
  } catch (e) {
    // ignore
  }
});
