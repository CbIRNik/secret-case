import type { PersistenceRepository } from '~~/backend/lib/persistence/contract';
import type { NotificationChannel, NotificationPayload, NotificationTemplate } from '../contract';

const templateToType: Record<NotificationTemplate, string> = {
  welcome: 'WELCOME',
  spin_result: 'SPIN_RESULT',
  gift_received: 'GIFT_REDEEMED',
  moderation_decision: 'MODERATION_DECISION',
  group_draw_finalized: 'GROUP_DRAW_FINALIZED',
  wallet_topup_confirmed: 'WALLET_TOPUP_CONFIRMED',
};

export function createInAppNotificationChannel(repository: PersistenceRepository): NotificationChannel {
  return {
    name: 'in-app',
    async send(userId: string, template: NotificationTemplate, data: NotificationPayload) {
      await repository.createNotification({
        userId,
        type: templateToType[template],
        title: String(data.title ?? 'Notification'),
        body: String(data.body ?? ''),
        metadata: data,
      });
    },
  };
}
