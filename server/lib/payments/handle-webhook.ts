import { createError } from 'h3';
import type { H3Event } from 'h3';
import { assertPaymentWebhookSecurity, getPaymentProvider } from './dispatcher';

export async function handlePaymentWebhook(event: H3Event) {
  assertPaymentWebhookSecurity(event);
  const provider = getPaymentProvider(event);
  const result = await provider.handleWebhook(event);
  if (!result.handled) {
    throw createError({ statusCode: 400, statusMessage: 'Webhook not handled' });
  }

  return {
    ok: true,
    provider: provider.name,
    topupId: result.topupId,
    status: result.status,
  };
}
