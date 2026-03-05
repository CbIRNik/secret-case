import { createError, getHeader } from 'h3';
import type { H3Event } from 'h3';

type AntiFraudAction = 'WALLET_TOPUP' | 'SPIN_EXECUTE' | 'GIFT_REDEEM';
type AntiFraudDecision = 'ALLOW' | 'REJECT';

export interface AntiFraudCheckInput {
  action: AntiFraudAction;
  userId: string;
  topupAmountMinor?: number;
  spinItemsCount?: number;
}

interface AntiFraudResult {
  decision: AntiFraudDecision;
  reasonCode: string;
}

interface RateState {
  startedAtMs: number;
  count: number;
}

const oneMinuteMs = 60_000;
const redeemRateState = new Map<string, RateState>();

function evalRateLimit(key: string, limit: number): boolean {
  const nowMs = Date.now();
  const state = redeemRateState.get(key);
  if (!state || nowMs - state.startedAtMs >= oneMinuteMs) {
    redeemRateState.set(key, { startedAtMs: nowMs, count: 1 });
    return true;
  }

  if (state.count >= limit) {
    return false;
  }

  state.count += 1;
  return true;
}

function evaluateAntiFraud(event: H3Event, input: AntiFraudCheckInput): AntiFraudResult {
  const config = useRuntimeConfig(event);
  const enabled = (config.mvp.antiFraudEnabled as string) === 'true';
  if (!enabled) {
    return { decision: 'ALLOW', reasonCode: 'DISABLED' };
  }

  const mockHeader = (getHeader(event, 'x-antifraud-mock') || '').toLowerCase();
  if (mockHeader === 'allow') {
    return { decision: 'ALLOW', reasonCode: 'MOCK_ALLOW' };
  }
  if (mockHeader === 'reject') {
    return { decision: 'REJECT', reasonCode: 'MANUAL_REJECT' };
  }

  const maxTopupMinor = Number(config.mvp.antiFraudMaxTopupMinor);
  const maxSpinItems = Number(config.mvp.antiFraudMaxSpinItems);
  const maxGiftRedeemsPerMinute = Number(config.mvp.antiFraudMaxGiftRedeemsPerMinute);

  if (
    input.action === 'WALLET_TOPUP'
    && Number.isFinite(input.topupAmountMinor)
    && Number.isFinite(maxTopupMinor)
    && maxTopupMinor > 0
    && (input.topupAmountMinor as number) > maxTopupMinor
  ) {
    return { decision: 'REJECT', reasonCode: 'TOPUP_AMOUNT_TOO_LARGE' };
  }

  if (
    input.action === 'SPIN_EXECUTE'
    && Number.isFinite(input.spinItemsCount)
    && Number.isFinite(maxSpinItems)
    && maxSpinItems > 0
    && (input.spinItemsCount as number) > maxSpinItems
  ) {
    return { decision: 'REJECT', reasonCode: 'SPIN_ITEMS_LIMIT_EXCEEDED' };
  }

  if (input.action === 'GIFT_REDEEM' && Number.isFinite(maxGiftRedeemsPerMinute) && maxGiftRedeemsPerMinute > 0) {
    const allowed = evalRateLimit(`gift:${input.userId}`, maxGiftRedeemsPerMinute);
    if (!allowed) {
      return { decision: 'REJECT', reasonCode: 'GIFT_REDEEM_RATE_LIMIT' };
    }
  }

  return { decision: 'ALLOW', reasonCode: 'PASSED' };
}

export function requireAntiFraudPass(event: H3Event, input: AntiFraudCheckInput) {
  const result = evaluateAntiFraud(event, input);
  if (result.decision === 'REJECT') {
    throw createError({
      statusCode: 429,
      statusMessage: 'Risk check failed',
      data: {
        antiFraud: result,
      },
    });
  }
}
