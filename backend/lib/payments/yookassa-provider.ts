import { Buffer } from 'node:buffer';
import type { H3Event } from 'h3';
import { createError, getRequestHeader, readBody } from 'h3';
import { getPersistenceRepository } from '~~/backend/lib/persistence';
import type { CreatePaymentParams, PaymentIntentStatus, PaymentProvider } from './contract';
import { commitTopupWithPushNotification } from './topup-success';

interface YooKassaPaymentResponse {
  id: string;
  status: string;
  confirmation?: {
    confirmation_url?: string;
  };
  metadata?: {
    topupId?: string;
  };
}

function mapYooKassaStatus(status: string): PaymentIntentStatus {
  if (status === 'succeeded') return 'succeeded';
  if (status === 'canceled') return 'canceled';
  if (status === 'pending' || status === 'waiting_for_capture') return 'processing';
  return 'unknown';
}

function toMoneyValue(minor: number): string {
  return (minor / 100).toFixed(2);
}

function getYooKassaAuthHeader(event: H3Event): string {
  const config = useRuntimeConfig(event);
  const shopId = String(config.mvp.yookassaShopId ?? '').trim();
  const secret = String(config.mvp.yookassaSecret ?? '').trim();
  if (!shopId || !secret) {
    throw createError({ statusCode: 500, statusMessage: 'YooKassa credentials are not configured' });
  }
  return `Basic ${Buffer.from(`${shopId}:${secret}`).toString('base64')}`;
}

async function requestYooKassa(event: H3Event, path: string, init: RequestInit) {
  const config = useRuntimeConfig(event);
  const base = String(config.mvp.yookassaApiBaseUrl || 'https://api.yookassa.ru').replace(/\/+$/, '');
  const endpoint = `${base}/v3`;
  const response = await fetch(`${endpoint}${path}`, init);
  if (!response.ok) {
    const body = await response.text();
    throw createError({ statusCode: 502, statusMessage: `YooKassa request failed: ${body || response.statusText}` });
  }
  return response.json() as Promise<YooKassaPaymentResponse>;
}

export function createYookassaPaymentProvider(event: H3Event): PaymentProvider {
  return {
    name: 'yookassa',

    async createPayment(params: CreatePaymentParams) {
      const config = useRuntimeConfig(event);
      const body = {
        amount: {
          value: toMoneyValue(params.amountMoneyMinor),
          currency: params.currency,
        },
        capture: true,
        confirmation: {
          type: 'redirect',
          return_url: String(config.mvp.paymentReturnUrl || 'http://localhost:3000/profile'),
        },
        metadata: {
          topupId: params.topupId,
          ...(params.metadata ?? {}),
        },
        description: `Wallet topup ${params.topupId}`,
      };

      const result = await requestYooKassa(event, '/payments', {
        method: 'POST',
        headers: {
          Authorization: getYooKassaAuthHeader(event),
          'Content-Type': 'application/json',
          'Idempotence-Key': `topup_${params.topupId}`,
        },
        body: JSON.stringify(body),
      });

      return {
        id: result.id,
        status: mapYooKassaStatus(result.status),
        provider: 'yookassa',
        redirectUrl: result.confirmation?.confirmation_url,
      };
    },

    async confirmPayment(paymentId: string) {
      const result = await requestYooKassa(event, `/payments/${paymentId}`, {
        method: 'GET',
        headers: {
          Authorization: getYooKassaAuthHeader(event),
        },
      });
      return mapYooKassaStatus(result.status);
    },

    async getPaymentStatus(paymentId: string) {
      const result = await requestYooKassa(event, `/payments/${paymentId}`, {
        method: 'GET',
        headers: {
          Authorization: getYooKassaAuthHeader(event),
        },
      });
      return mapYooKassaStatus(result.status);
    },

    async handleWebhook(webhookEvent: H3Event) {
      const body = (await readBody(webhookEvent)) as { event?: string; object?: YooKassaPaymentResponse } | null;
      if (!body?.event || !body.object?.id) {
        return { handled: false };
      }

      const topupId = body.object.metadata?.topupId;
      if (!topupId) {
        return { handled: false };
      }

      const repository = getPersistenceRepository(webhookEvent);
      const status = mapYooKassaStatus(body.object.status);
      await repository.setTopupPaymentContext(topupId, {
        provider: 'yookassa',
        providerPaymentId: body.object.id,
        status: status === 'succeeded' ? 'PENDING' : status === 'canceled' ? 'CANCELED' : 'PENDING',
      });
      if (status === 'succeeded') {
        const topup = await commitTopupWithPushNotification(webhookEvent, repository, topupId);
        return { handled: true, topupId, status: topup.status };
      }

      if (status === 'canceled') {
        return { handled: true, topupId, status: 'CANCELED' };
      }

      return { handled: true, topupId, status: 'PENDING' as const };
    },
  };
}

export function verifyYookassaWebhook(event: H3Event) {
  const config = useRuntimeConfig(event);
  const expectedSecret = String(config.mvp.paymentWebhookSecret ?? '').trim();
  if (!expectedSecret) return;

  const provided = String(getRequestHeader(event, 'x-payment-webhook-secret') ?? '').trim();
  if (!provided || provided !== expectedSecret) {
    throw createError({ statusCode: 401, statusMessage: 'Invalid webhook secret' });
  }
}
