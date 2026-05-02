import type { H3Event } from 'h3';
import { notifyWalletTopupConfirmed } from '~~/backend/lib/notifications';
import type { PersistenceRepository } from '~~/backend/lib/persistence/contract';

export async function commitTopupWithPushNotification(
  event: H3Event,
  repository: PersistenceRepository,
  topupId: string,
) {
  const existingTopup = await repository.findTopup(topupId);
  const shouldSendPush = existingTopup?.status !== 'SUCCEEDED';
  const committed = await repository.commitTopup(topupId);

  if (shouldSendPush) {
    await notifyWalletTopupConfirmed(event, {
      userId: committed.userId,
      topupId: committed.id,
      berriesCredited: committed.berriesCredited,
      amountMoneyMinor: committed.amountMoneyMinor,
      currency: committed.currency,
    });
  }

  return committed;
}
