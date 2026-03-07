import { handlePaymentWebhook } from '~~/server/lib/payments/handle-webhook';

export default defineEventHandler(async (event) => {
  return handlePaymentWebhook(event);
});
