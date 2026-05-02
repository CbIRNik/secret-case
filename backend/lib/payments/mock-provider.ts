import type { H3Event } from 'h3';
import { readBody } from 'h3';
import { getPersistenceRepository } from '~~/backend/lib/persistence';
import type { CreatePaymentParams, PaymentProvider } from './contract';
import { commitTopupWithPushNotification } from './topup-success';

function getMockPaymentId(topupId: string) {
  return `mock_pi_${topupId}`;
}

function extractTopupId(paymentId: string): string | null {
  if (typeof paymentId !== 'string' || !paymentId.startsWith('mock_pi_')) return null;
  return paymentId.slice('mock_pi_'.length);
}

export function createMockPaymentProvider(_event: H3Event): PaymentProvider {
  return {
    name: 'mock',
    async createPayment(params: CreatePaymentParams) {
      return {
        id: getMockPaymentId(params.topupId),
        status: 'requires_confirmation',
        provider: 'mock',
      };
    },

    async confirmPayment(paymentId: string) {
      const topupId = extractTopupId(paymentId);
      if (!topupId) return 'unknown';
      return 'succeeded';
    },

    async getPaymentStatus(paymentId: string) {
      const topupId = extractTopupId(paymentId);
      if (!topupId) return 'unknown';
      return 'requires_confirmation';
    },

    async handleWebhook(event: H3Event) {
      const body = (await readBody(event)) as { type?: string; topupId?: string } | null;
      if (!body || typeof body.type !== 'string' || typeof body.topupId !== 'string') {
        return { handled: false };
      }

      const repository = getPersistenceRepository(event);
      if (body.type === 'payment_succeeded') {
        const topup = await commitTopupWithPushNotification(event, repository, body.topupId);
        return { handled: true, topupId: body.topupId, status: topup.status };
      }

      if (body.type === 'payment_failed') {
        const topup = await repository.updateTopupStatus(body.topupId, 'FAILED');
        return { handled: true, topupId: body.topupId, status: topup.status };
      }

      if (body.type === 'payment_canceled') {
        const topup = await repository.updateTopupStatus(body.topupId, 'CANCELED');
        return { handled: true, topupId: body.topupId, status: topup.status };
      }

      return { handled: false };
    },
  };
}
