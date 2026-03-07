import type { H3Event } from 'h3';
import { createError } from 'h3';
import type { PaymentProvider } from './contract';
import { createMockPaymentProvider } from './mock-provider';
import { createYookassaPaymentProvider, verifyYookassaWebhook } from './yookassa-provider';

function resolveProvider(providerName: string, event: H3Event): PaymentProvider {
  if (providerName === 'mock') return createMockPaymentProvider(event);
  if (providerName === 'yookassa') return createYookassaPaymentProvider(event);
  throw createError({ statusCode: 500, statusMessage: `Unknown payment provider: ${providerName}` });
}

export function getPaymentProvider(event: H3Event, explicitProvider?: string): PaymentProvider {
  const config = useRuntimeConfig(event);
  const providerName = String(explicitProvider || config.mvp.paymentProvider || 'mock').toLowerCase();
  return resolveProvider(providerName, event);
}

export function assertPaymentWebhookSecurity(event: H3Event) {
  const provider = getPaymentProvider(event);
  if (provider.name === 'yookassa') {
    verifyYookassaWebhook(event);
  }
}
