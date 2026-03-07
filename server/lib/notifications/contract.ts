export type NotificationChannelName = 'email' | 'in-app' | 'telegram';

export type NotificationTemplate =
  | 'welcome'
  | 'spin_result'
  | 'gift_received'
  | 'moderation_decision'
  | 'group_draw_finalized'
  | 'wallet_topup_confirmed';

export interface NotificationPayload {
  title?: string;
  body?: string;
  [key: string]: unknown;
}

export interface NotificationChannel {
  readonly name: NotificationChannelName;
  send(userId: string, template: NotificationTemplate, data: NotificationPayload): Promise<void>;
}
