import type { H3Event } from 'h3';
import type { WalletTopup } from '~~/backend/lib/m1-types';

export interface CreatePaymentParams {
  topupId: string;
  amountMoneyMinor: number;
  currency: string;
  metadata?: Record<string, unknown>;
}

export type PaymentIntentStatus =
  | 'requires_confirmation'
  | 'processing'
  | 'succeeded'
  | 'failed'
  | 'canceled'
  | 'unknown';

export interface PaymentIntent {
  id: string;
  status: PaymentIntentStatus;
  provider: string;
  redirectUrl?: string;
}

export interface PaymentWebhookResult {
  handled: boolean;
  topupId?: string;
  status?: WalletTopup['status'];
}

export interface PaymentProvider {
  name: string;
  createPayment(params: CreatePaymentParams): Promise<PaymentIntent>;
  confirmPayment?(paymentId: string): Promise<PaymentIntentStatus>;
  getPaymentStatus?(paymentId: string): Promise<PaymentIntentStatus>;
  handleWebhook(event: H3Event): Promise<PaymentWebhookResult>;
}

export function mapPaymentStatusToTopupStatus(status: PaymentIntentStatus): WalletTopup['status'] {
  if (status === 'succeeded') return 'SUCCEEDED';
  if (status === 'failed') return 'FAILED';
  if (status === 'canceled') return 'CANCELED';
  return 'PENDING';
}
