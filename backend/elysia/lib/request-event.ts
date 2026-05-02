import { EventEmitter } from "node:events";
import type { IncomingMessage, ServerResponse } from "node:http";
import { createEvent, type EventHandler, type H3Event } from "h3";

const PARSED_BODY_SYMBOL = Symbol.for("h3ParsedBody");
const REQUEST_EVENT_KEY = "__requestEvent__";
const REQUEST_FINISHED_KEY = "__requestFinished__";

type HeaderValue = string | string[] | number | undefined;
type RuntimeConfig = ReturnType<typeof useRuntimeConfig>;
type RequestNitroContext = {
  errors: Error[];
  runtimeConfig?: RuntimeConfig;
};
type RequestWebContext = NonNullable<H3Event["web"]>;

class RequestBridgeResponse extends EventEmitter {
  statusCode = 200;
  statusMessage = "";
  headersSent = false;
  writableEnded = false;
  socket = {
    remoteAddress: undefined as string | undefined,
    write: (_chunk: string, _encoding?: BufferEncoding, cb?: () => void) => cb?.(),
  };

  private readonly headers = new Map<string, string | string[]>();

  setHeader(name: string, value: HeaderValue) {
    if (typeof value === "undefined") {
      this.headers.delete(name.toLowerCase());
      return;
    }

    if (Array.isArray(value)) {
      this.headers.set(
        name.toLowerCase(),
        value.map((item) => String(item)),
      );
      return;
    }

    this.headers.set(name.toLowerCase(), String(value));
  }

  appendHeader(name: string, value: HeaderValue) {
    if (typeof value === "undefined") {
      return;
    }

    const key = name.toLowerCase();
    const current = this.headers.get(key);
    const next = Array.isArray(value) ? value.map((item) => String(item)) : [String(value)];
    if (next.length === 0) {
      return;
    }

    if (!current) {
      this.headers.set(key, next.length === 1 ? next[0]! : next);
      return;
    }

    const merged = Array.isArray(current) ? [...current, ...next] : [current, ...next];
    this.headers.set(key, merged);
  }

  getHeader(name: string) {
    return this.headers.get(name.toLowerCase());
  }

  getHeaders() {
    return Object.fromEntries(this.headers.entries());
  }

  removeHeader(name: string) {
    this.headers.delete(name.toLowerCase());
  }

  end() {
    this.headersSent = true;
    this.writableEnded = true;
  }
}

type RequestBridgeRequest = {
  method: string;
  url: string;
  headers: Record<string, string>;
  socket: { remoteAddress?: string };
  body?: unknown;
  rawBody?: unknown;
  on: (_event: string, _listener: (...args: unknown[]) => void) => void;
};

type RequestBridgeNodeRequest = IncomingMessage & RequestBridgeRequest & {
  [PARSED_BODY_SYMBOL]?: unknown;
};

type RequestBridgeNodeResponse = ServerResponse & RequestBridgeResponse;

type MutableRequestEvent = H3Event & {
  node: {
    req: RequestBridgeNodeRequest;
    res: RequestBridgeNodeResponse;
  };
  web?: RequestWebContext;
  context: H3Event["context"] & {
    nitro?: RequestNitroContext;
  };
  _path?: string;
  _headers?: Headers;
  _requestBody?: BodyInit;
};

export type RequestHandlerContext = {
  request: Request;
  set: {
    headers: Record<string, string | string[] | number>;
    status?: number | string;
    redirect?: string;
    cookie?: Record<string, unknown>;
  };
  body?: unknown;
  params?: Record<string, string | undefined>;
  query?: Record<string, unknown>;
  server?: {
    requestIP?: (request: Request) => { address?: string | null } | null;
  } | null;
  [REQUEST_EVENT_KEY]?: H3Event;
  [REQUEST_FINISHED_KEY]?: boolean;
};

type HandlerOptions = {
  params?: Record<string, string | undefined>;
  query?: Record<string, unknown>;
  body?: unknown;
  rawBody?: unknown;
};

export function requestMutationOptions(
  context: RequestHandlerContext,
  params?: Record<string, string | undefined>,
): HandlerOptions {
  return {
    body: context.body,
    params,
  };
}

export function trailingPath(request: Request, prefix: string) {
  const pathname = new URL(request.url).pathname;
  return pathname.startsWith(prefix) ? pathname.slice(prefix.length) : "";
}

function getRequestIp(context: RequestHandlerContext) {
  const forwarded = context.request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim();
  }

  return context.server?.requestIP?.(context.request)?.address ?? undefined;
}

function getRequestUrl(context: RequestHandlerContext, query?: Record<string, unknown>) {
  const url = new URL(context.request.url);

  if (query) {
    url.search = "";
    for (const [key, value] of Object.entries(query)) {
      if (typeof value === "undefined" || value === null || value === "") {
        continue;
      }

      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
        continue;
      }

      url.searchParams.set(key, String(value));
    }
  }

  return `${url.pathname}${url.search}`;
}

function getRequestHeaders(request: Request): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const [key, value] of request.headers.entries()) {
    headers[key] = value;
  }
  return headers;
}

function getMutableRequestEvent(event: H3Event): MutableRequestEvent {
  return event as MutableRequestEvent;
}

function createRequestWebContext(request: Request): RequestWebContext {
  return {
    request,
    url: new URL(request.url),
  };
}

function ensureNitroContext(event: MutableRequestEvent) {
  if (!event.context.nitro) {
    event.context.nitro = {
      errors: [],
      runtimeConfig: useRuntimeConfig(),
    };
    return;
  }

  event.context.nitro.errors ??= [];
  event.context.nitro.runtimeConfig ??= useRuntimeConfig();
}

function ensureRequestEvent(context: RequestHandlerContext) {
  if (context[REQUEST_EVENT_KEY]) {
    return context[REQUEST_EVENT_KEY]!;
  }

  const req: RequestBridgeRequest = {
    method: context.request.method.toUpperCase(),
    url: getRequestUrl(context),
    headers: getRequestHeaders(context.request),
    socket: {
      remoteAddress: getRequestIp(context),
    },
    on: () => undefined,
  };

  const res = new RequestBridgeResponse();
  const event = createEvent(
    req as unknown as IncomingMessage,
    res as unknown as ServerResponse,
  );
  const mutableEvent = getMutableRequestEvent(event);
  mutableEvent.web = createRequestWebContext(context.request);
  ensureNitroContext(mutableEvent);
  context[REQUEST_EVENT_KEY] = event;
  context[REQUEST_FINISHED_KEY] = false;

  return event;
}

function resetRequestEvent(event: H3Event, context: RequestHandlerContext, options: HandlerOptions) {
  const mutableEvent = getMutableRequestEvent(event);
  const req = mutableEvent.node.req;

  req.method = context.request.method.toUpperCase();
  req.url = getRequestUrl(context, options.query);
  req.headers = getRequestHeaders(context.request);
  req.socket.remoteAddress = getRequestIp(context);

  if (typeof options.body !== "undefined") {
    req.body = options.body;
    req.rawBody = options.body;
    req[PARSED_BODY_SYMBOL] = options.body;
    mutableEvent._requestBody = options.body as BodyInit;
  } else if (typeof options.rawBody !== "undefined") {
    req.body = undefined;
    req.rawBody = options.rawBody;
    delete req[PARSED_BODY_SYMBOL];
    mutableEvent._requestBody = options.rawBody as BodyInit;
  } else {
    req.body = undefined;
    req.rawBody = undefined;
    delete req[PARSED_BODY_SYMBOL];
    mutableEvent._requestBody = undefined;
  }

  mutableEvent.web = createRequestWebContext(context.request);
  ensureNitroContext(mutableEvent);
  mutableEvent.context.params = Object.fromEntries(
    Object.entries(options.params ?? {}).filter((entry): entry is [string, string] =>
      typeof entry[1] === "string",
    ),
  );
  mutableEvent._path = undefined;
  mutableEvent._headers = undefined;
}

export function applyRequestResponse(context: RequestHandlerContext) {
  const event = ensureRequestEvent(context);
  const response = event.node.res as unknown as RequestBridgeResponse;
  context.set ??= {
    headers: {},
  };
  context.set.headers ??= {};

  context.set.headers = {
    ...context.set.headers,
    ...response.getHeaders(),
  };

  if (response.statusCode && response.statusCode !== 200) {
    context.set.status = response.statusCode;
  }
}

export function finalizeRequestResponse(context: RequestHandlerContext, statusCode?: number) {
  if (context[REQUEST_FINISHED_KEY]) {
    return;
  }

  const event = ensureRequestEvent(context);
  const response = event.node.res as unknown as RequestBridgeResponse;

  if (typeof statusCode === "number") {
    response.statusCode = statusCode;
  }

  response.headersSent = true;
  response.writableEnded = true;
  response.emit("finish");
  context[REQUEST_FINISHED_KEY] = true;
}

export async function runRequestMiddleware(
  context: RequestHandlerContext,
  middleware: EventHandler,
) {
  const event = ensureRequestEvent(context);
  resetRequestEvent(event, context, {});
  await middleware(event);
  applyRequestResponse(context);
}

export async function runRequestHandler<T>(
  context: RequestHandlerContext,
  handler: EventHandler,
  options: HandlerOptions = {},
) {
  const event = ensureRequestEvent(context);
  resetRequestEvent(event, context, options);
  const result = await handler(event);
  applyRequestResponse(context);
  return result as T;
}

export function getRequestEvent(context: RequestHandlerContext) {
  return ensureRequestEvent(context);
}
