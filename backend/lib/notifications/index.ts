import type { H3Event } from 'h3';
import { getPersistenceRepository } from '~~/backend/lib/persistence';
import type { NotificationChannel, NotificationPayload, NotificationTemplate } from './contract';
import { createEmailNotificationChannel } from './channels/email';
import { createInAppNotificationChannel } from './channels/in-app';
import { createTelegramNotificationChannel } from './channels/telegram';

type ModerationDecision = 'APPROVED' | 'REJECTED';

interface NotificationService {
  send(userId: string, template: NotificationTemplate, data: NotificationPayload): Promise<void>;
}

function resolveChannels(event: H3Event): NotificationChannel[] {
  const repository = getPersistenceRepository(event);
  return [
    createInAppNotificationChannel(repository),
    createEmailNotificationChannel(),
    createTelegramNotificationChannel(),
  ];
}

function createService(event: H3Event): NotificationService {
  const channels = resolveChannels(event);
  return {
    async send(userId: string, template: NotificationTemplate, data: NotificationPayload) {
      await Promise.all(channels.map((channel) => channel.send(userId, template, data)));
    },
  };
}

export async function notifySpinResult(
  event: H3Event,
  payload: { userId: string; spinId: string; winningTitle: string; finalPriceBerries: number },
) {
  const service = createService(event);
  await service.send(payload.userId, 'spin_result', {
    title: 'Spin completed',
    body: `You won "${payload.winningTitle}" for ${payload.finalPriceBerries} berries.`,
    spinId: payload.spinId,
    winningTitle: payload.winningTitle,
    finalPriceBerries: payload.finalPriceBerries,
  });
}

export async function notifyGiftRedeemed(
  event: H3Event,
  payload: { userId: string; code: string; discountBerries: number; expiresAt: string | null },
) {
  const service = createService(event);
  await service.send(payload.userId, 'gift_received', {
    title: 'Gift code redeemed',
    body: `Code ${payload.code} is active with ${payload.discountBerries} berries discount.`,
    code: payload.code,
    discountBerries: payload.discountBerries,
    expiresAt: payload.expiresAt,
  });
}

export async function notifyModerationDecision(
  event: H3Event,
  payload: {
    sellerId: string;
    changeRequestId: string;
    productId: string;
    decision: ModerationDecision;
    reason?: string | null;
  },
) {
  const service = createService(event);
  await service.send(payload.sellerId, 'moderation_decision', {
    title: `Change request ${payload.decision.toLowerCase()}`,
    body:
      payload.decision === 'APPROVED'
        ? `Your product update request ${payload.changeRequestId} was approved.`
        : `Your product update request ${payload.changeRequestId} was rejected${payload.reason ? `: ${payload.reason}` : '.'}`,
    changeRequestId: payload.changeRequestId,
    productId: payload.productId,
    decision: payload.decision,
    reason: payload.reason ?? null,
  });
}

export async function notifyGroupDrawFinalized(
  event: H3Event,
  payload: { userId: string; groupDrawId: string; title: string },
) {
  const service = createService(event);
  await service.send(payload.userId, 'group_draw_finalized', {
    title: 'Group draw finalized',
    body: `Group draw "${payload.title}" has been finalized.`,
    groupDrawId: payload.groupDrawId,
  });
}

export async function notifyWalletTopupConfirmed(
  event: H3Event,
  payload: { userId: string; topupId: string; berriesCredited: number; amountMoneyMinor: number; currency: string },
) {
  const service = createService(event);
  await service.send(payload.userId, 'wallet_topup_confirmed', {
    title: 'Wallet topup confirmed',
    body: `Topup ${payload.topupId} credited ${payload.berriesCredited} berries.`,
    topupId: payload.topupId,
    berriesCredited: payload.berriesCredited,
    amountMoneyMinor: payload.amountMoneyMinor,
    currency: payload.currency,
  });
}
