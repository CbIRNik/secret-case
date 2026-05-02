import type { H3Event } from 'h3';

export type AntiFraudAction = 'WALLET_TOPUP' | 'SPIN_EXECUTE' | 'GIFT_REDEEM';

export interface AntiFraudEvaluateInput {
  action: AntiFraudAction;
  userId: string;
  topupAmountMinor?: number;
  spinItemsCount?: number;
}

export interface AntiFraudSignal {
  code: string;
  score: number;
  severity: 'low' | 'medium' | 'high';
  message: string;
  metadata?: Record<string, unknown>;
}

export interface AntiFraudDecision {
  allowed: boolean;
  reason: string;
  riskScore: number;
  shouldBlockAccount: boolean;
  signals: AntiFraudSignal[];
}

export interface AntiFraudLogEvent {
  userId: string;
  action: AntiFraudAction;
  allowed: boolean;
  reason: string;
  riskScore: number;
  signals: AntiFraudSignal[];
  ipAddress?: string;
  country?: string;
  deviceFingerprint?: string;
  topupAmountMinor?: number;
  createdAt: string;
}

export interface AntiFraudEngine {
  evaluate(event: H3Event, input: AntiFraudEvaluateInput): Promise<AntiFraudDecision>;
}
