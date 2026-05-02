import { getPrismaClient } from '~~/backend/lib/persistence/prisma-client';
import type { NotificationChannel, NotificationPayload, NotificationTemplate } from '../contract';

export function createTelegramNotificationChannel(): NotificationChannel {
  return {
    name: 'telegram',
    async send(userId: string, template: NotificationTemplate, data: NotificationPayload) {
      try {
        const prisma = getPrismaClient();
        const binding = await prisma.notificationTelegramChat.findUnique({
          where: { userId },
          select: { chatId: true },
        });

        if (!binding) {
          return;
        }

        console.info(
          `[notifications:telegram] chat=${binding.chatId} template=${template} title=${String(data.title ?? '')}`,
        );
      } catch {
        // Telegram bindings are optional and unavailable in in-memory mode.
      }
    },
  };
}
