import type { ICoreApi } from "./contract";
import type {
  NotificationsMarkAllReadResponse,
  NotificationDto,
} from "~~/core/contracts/api";

export type ApiClient = NonNullable<ReturnType<typeof useNuxtApp>["$api"]>;

type EdenErrorLike = {
  status?: unknown;
  value?: unknown;
  message?: string;
  name?: string;
} | null;

type EdenResult<TData> = {
  data: TData | null;
  error: EdenErrorLike;
  status: number;
  response: Response;
};

export function getApiClient(): ApiClient {
  return useNuxtApp().$api;
}

export const apiClient = new Proxy({} as ApiClient, {
  get(_target, key, receiver) {
    return Reflect.get(getApiClient() as unknown as object, key, receiver);
  },
});

function errorPayload(error: EdenErrorLike) {
  if (!error || typeof error.value === "undefined" || error.value === null) {
    return null;
  }

  return typeof error.value === "object"
    ? (error.value as Record<string, unknown>)
    : { message: String(error.value) };
}

function resolveErrorPath(response: Response, fallback?: string) {
  if (fallback) {
    return fallback;
  }

  if (!response.url) {
    return "unknown";
  }

  try {
    const url = new URL(response.url);
    return url.pathname || response.url;
  } catch {
    return response.url;
  }
}

function normalizeEdenError(
  result: EdenResult<unknown>,
  fallbackPath?: string,
) {
  const status =
    typeof result.error?.status === "number"
      ? result.error.status
      : result.status;
  const payload = errorPayload(result.error);
  const statusMessage =
    (typeof payload?.statusMessage === "string" && payload.statusMessage) ||
    (typeof payload?.message === "string" && payload.message) ||
    result.error?.message ||
    "Request failed";
  const path = resolveErrorPath(result.response, fallbackPath);

  const error = new Error(`${path}: ${status} ${statusMessage}`) as Error & {
    status: number;
    statusCode: number;
    statusMessage: string;
    data: Record<string, unknown> | null;
    response: {
      status: number;
      _data: Record<string, unknown> | null;
    };
  };

  error.status = status;
  error.statusCode = status;
  error.statusMessage = statusMessage;
  error.data = payload;
  error.response = {
    status,
    _data: payload,
  };

  return error;
}

async function edenOk<TData>(
  request: Promise<EdenResult<TData>>,
  fallbackPath?: string,
): Promise<TData> {
  const result = await request;
  if (result.error) {
    throw normalizeEdenError(result as EdenResult<unknown>, fallbackPath);
  }

  if (result.data === null) {
    throw normalizeEdenError(
      {
        ...result,
        error: {
          status: result.status,
          message: "Empty response body",
          value: null,
        },
      },
      fallbackPath,
    );
  }

  return result.data;
}

function createCoreApi(client: ApiClient): ICoreApi {
  return {
    auth: {
      session: () =>
        edenOk(client.v1.auth.session.get(), "/api/v1/auth/session"),
      providers: () =>
        edenOk(client.v1.auth.providers.get(), "/api/v1/auth/providers"),
      me: () => edenOk(client.v1.me.get(), "/api/v1/me"),
      logout: () => edenOk(client.v1.auth.logout.post(), "/api/v1/auth/logout"),
    },
    wallet: {
      get: () => edenOk(client.v1.wallet.get(), "/api/v1/wallet"),
      ledger: (query) =>
        edenOk(
          client.v1.wallet.ledger.get({
            query,
          }),
          "/api/v1/wallet/ledger",
        ),
      createTopup: (payload, idempotencyKey) =>
        edenOk(
          client.v1.wallet.topups.post(payload, {
            headers: { "Idempotency-Key": idempotencyKey },
          }),
          "/api/v1/wallet/topups",
        ),
      confirmTopup: (topupId, idempotencyKey) =>
        edenOk(
          client.v1.wallet.topups({ id: topupId }).confirm.post(undefined, {
            headers: { "Idempotency-Key": idempotencyKey },
          }),
          `/api/v1/wallet/topups/${topupId}/confirm`,
        ),
      getTopup: (topupId) =>
        edenOk(
          client.v1.wallet.topups({ id: topupId }).get(),
          `/api/v1/wallet/topups/${topupId}`,
        ),
    },
    catalog: {
      products: () =>
        edenOk(client.v1.catalog.products.get(), "/api/v1/catalog/products"),
      moderationProducts: () =>
        edenOk(
          client.v1.catalog.moderation.products.get(),
          "/api/v1/catalog/moderation/products",
        ),
      sellerProducts: () =>
        edenOk(
          client.v1.catalog.seller.products.get(),
          "/api/v1/catalog/seller/products",
        ),
      createProduct: (payload) =>
        edenOk(
          client.v1.catalog.products.post(payload),
          "/api/v1/catalog/products",
        ),
      updateProduct: (id, payload) =>
        edenOk(
          client.v1.catalog.products({ id }).patch(payload),
          `/api/v1/catalog/products/${id}`,
        ),
      createChangeRequest: (payload) =>
        edenOk(
          client.v1.catalog["change-requests"].post(payload),
          "/api/v1/catalog/change-requests",
        ),
      moderationChangeRequests: () =>
        edenOk(
          client.v1.catalog.moderation["change-requests"].get(),
          "/api/v1/catalog/moderation/change-requests",
        ),
      approveChangeRequest: (id) =>
        edenOk(
          client.v1.catalog.moderation["change-requests"]({
            id,
          }).approve.post(),
          `/api/v1/catalog/moderation/change-requests/${id}/approve`,
        ),
      rejectChangeRequest: (id, payload) =>
        edenOk(
          client.v1.catalog.moderation["change-requests"]({ id }).reject.post(
            payload,
          ),
          `/api/v1/catalog/moderation/change-requests/${id}/reject`,
        ),
      blockProduct: (id) =>
        edenOk(
          client.v1.catalog.products({ id }).block.post(),
          `/api/v1/catalog/products/${id}/block`,
        ),
      unblockProduct: (id) =>
        edenOk(
          client.v1.catalog.products({ id }).unblock.post(),
          `/api/v1/catalog/products/${id}/unblock`,
        ),
      wbSearch: (query) =>
        edenOk(
          client.v1.catalog.wb.search.get({ query: { q: query } }),
          "/api/v1/catalog/wb/search",
        ),
      wbAdd: (wbProductId) =>
        edenOk(
          client.v1.catalog.wb.add.post({ wbProductId }),
          "/api/v1/catalog/wb/add",
        ),
      wbSync: () =>
        edenOk(client.v1.catalog.wb.sync.post(), "/api/v1/catalog/wb/sync"),
      search: (query) =>
        edenOk(
          client.v1.catalog.search.get({ query }),
          "/api/v1/catalog/search",
        ),
    },
    files: {
      uploadImage: (file) =>
        edenOk(client.v1.files.upload.post({ file }), "/api/v1/files/upload"),
    },
    spins: {
      quote: (payload) =>
        edenOk(client.v1.spins.quote.post(payload), "/api/v1/spins/quote"),
      execute: (payload, idempotencyKey) =>
        edenOk(
          client.v1.spins.post(payload, {
            headers: { "Idempotency-Key": idempotencyKey },
          }),
          "/api/v1/spins",
        ),
      history: (query) =>
        edenOk(
          client.v1.me.history.spins.get({ query }),
          "/api/v1/me/history/spins",
        ),
      historyById: (id) =>
        edenOk(
          client.v1.me.history.spins({ id }).get(),
          `/api/v1/me/history/spins/${id}`,
        ),
    },
    gifts: {
      redeem: (code, idempotencyKey) =>
        edenOk(
          client.v1.gifts.redeem.post(
            { code },
            {
              headers: { "Idempotency-Key": idempotencyKey },
            },
          ),
          "/api/v1/gifts/redeem",
        ),
      create: (payload) =>
        edenOk(client.v1.issuer.gifts.post(payload), "/api/v1/issuer/gifts"),
    },
    notifications: {
      list: (query) =>
        edenOk(client.v1.notifications.get({ query }), "/api/v1/notifications"),
      markRead: async (id): Promise<{ item: NotificationDto }> =>
        edenOk(
          client.v1.notifications({ id }).read.post(),
          `/api/v1/notifications/${id}/read`,
        ),
      markAllRead: (): Promise<NotificationsMarkAllReadResponse> =>
        edenOk(
          client.v1.notifications["read-all"].post(),
          "/api/v1/notifications/read-all",
        ),
    },
    ab: {
      flags: (keys) =>
        edenOk(
          client.v1.ab.flags.get({
            query: { keys: keys.join(",") },
          }),
          "/api/v1/ab/flags",
        ),
    },
    groupDraws: {
      create: (payload) =>
        edenOk(client.v1["group-draws"].post(payload), "/api/v1/group-draws"),
      list: (query) =>
        edenOk(client.v1["group-draws"].get({ query }), "/api/v1/group-draws"),
      get: (id) =>
        edenOk(
          client.v1["group-draws"]({ id }).get(),
          `/api/v1/group-draws/${id}`,
        ),
      update: (id, payload) =>
        edenOk(
          client.v1["group-draws"]({ id }).patch(payload),
          `/api/v1/group-draws/${id}`,
        ),
      join: (id, idempotencyKey) =>
        edenOk(
          client.v1["group-draws"]({ id }).entries.post(undefined, {
            headers: { "Idempotency-Key": idempotencyKey },
          }),
          `/api/v1/group-draws/${id}/entries`,
        ),
      finalize: (id) =>
        edenOk(
          client.v1["group-draws"]({ id }).finalize.post(),
          `/api/v1/group-draws/${id}/finalize`,
        ),
    },
    admin: {
      dashboard: () =>
        edenOk(client.v1.admin.dashboard.get(), "/api/v1/admin/dashboard"),
      config: () =>
        edenOk(client.v1.admin.config.get(), "/api/v1/admin/config"),
      patchConfig: (patch) =>
        edenOk(client.v1.admin.config.patch({ patch }), "/api/v1/admin/config"),
      deleteConfigKey: (key) =>
        edenOk(
          client.v1.admin.config({ key }).delete(),
          `/api/v1/admin/config/${key}`,
        ),
      audit: (query) =>
        edenOk(client.v1.admin.audit.get({ query }), "/api/v1/admin/audit"),
      experiments: (query) =>
        edenOk(
          client.v1.admin.experiments.get({ query }),
          "/api/v1/admin/experiments",
        ),
      createExperiment: (payload) =>
        edenOk(
          client.v1.admin.experiments.post(payload),
          "/api/v1/admin/experiments",
        ),
      experimentAction: (id, action) =>
        edenOk(
          client.v1.admin.experiments({ id }).action.post({ action }),
          `/api/v1/admin/experiments/${id}/action`,
        ),
      experimentReport: (id) =>
        edenOk(
          client.v1.admin.experiments({ id }).report.get(),
          `/api/v1/admin/experiments/${id}/report`,
        ),
      antiFraudSignals: (query) =>
        edenOk(
          client.v1.admin["anti-fraud"].signals.get({ query }),
          "/api/v1/admin/anti-fraud/signals",
        ),
      users: () => edenOk(client.v1.admin.users.get(), "/api/v1/admin/users"),
      patchUsers: (payload) =>
        edenOk(client.v1.admin.users.patch(payload), "/api/v1/admin/users"),
      blockUser: (id) =>
        edenOk(
          client.v1.admin.users({ id }).block.post(),
          `/api/v1/admin/users/${id}/block`,
        ),
    },
  } satisfies ICoreApi;
}

export const coreApi = createCoreApi(apiClient);

export type { ICoreApi, SpinQuotePayload } from "./contract";
