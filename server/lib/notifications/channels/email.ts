import type { NotificationChannel, NotificationPayload, NotificationTemplate } from '../contract';

export function createEmailNotificationChannel(): NotificationChannel {
  return {
    name: 'email',
    async send(userId: string, template: NotificationTemplate, data: NotificationPayload) {
      console.info(
        `[notifications:email] user=${userId} template=${template} title=${String(data.title ?? '')}`,
      );
    },
  };
}
