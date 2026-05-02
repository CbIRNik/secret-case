import { getHeader, getRequestIP } from 'h3';
import type { H3Event } from 'h3';
import { getPersistenceRepository, isPrismaPersistence } from '~~/backend/lib/persistence';
import type { AntiFraudDecision, AntiFraudEngine, AntiFraudEvaluateInput, AntiFraudSignal } from './contract';
import { getAverageTopupAmountMinor, recordDeviceAndCount, recordVelocityAndCount } from './signals-store';

const oneMinuteMs = 60_000;

function severityByScore(score: number): AntiFraudSignal['severity'] {
  if (score >= 80) return 'high';
  if (score >= 40) return 'medium';
  return 'low';
}

function asNumber(value: unknown, fallback: number) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function parseCountries(raw: string) {
  return new Set(
    raw
      .split(',')
      .map((value) => value.trim().toUpperCase())
      .filter(Boolean),
  );
}

function safeGetRequestIp(event: H3Event): string | undefined {
  try {
    return getRequestIP(event, { xForwardedFor: true }) || undefined;
  } catch {
    const forwarded = event.node?.req?.headers?.['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.length > 0) {
      const firstIp = forwarded.split(',')[0];
      return firstIp ? firstIp.trim() : undefined;
    }
    return event.node?.req?.socket?.remoteAddress || undefined;
  }
}

export const antiFraudEngine: AntiFraudEngine = {
  async evaluate(event: H3Event, input: AntiFraudEvaluateInput): Promise<AntiFraudDecision> {
    const config = useRuntimeConfig(event);
    const enabled = (config.mvp.antiFraudEnabled as string) === 'true';

    if (!enabled) {
      return {
        allowed: true,
        reason: 'DISABLED',
        riskScore: 0,
        shouldBlockAccount: false,
        signals: [],
      };
    }

    const mockHeader = (getHeader(event, 'x-antifraud-mock') || '').toLowerCase();
    if (mockHeader === 'allow') {
      return {
        allowed: true,
        reason: 'MOCK_ALLOW',
        riskScore: 0,
        shouldBlockAccount: false,
        signals: [],
      };
    }

    if (mockHeader === 'reject') {
      return {
        allowed: false,
        reason: 'MANUAL_REJECT',
        riskScore: 100,
        shouldBlockAccount: true,
        signals: [
          {
            code: 'manual_reject',
            score: 100,
            severity: 'high',
            message: 'Forced reject by x-antifraud-mock header',
          },
        ],
      };
    }

    const usePrisma = isPrismaPersistence(event);
    const repository = getPersistenceRepository(event);
    const signals: AntiFraudSignal[] = [];

    const maxTopupMinor = asNumber(config.mvp.antiFraudMaxTopupMinor, 3_000_000);
    const maxSpinItems = asNumber(config.mvp.antiFraudMaxSpinItems, 20);
    const maxGiftRedeemsPerMinute = asNumber(config.mvp.antiFraudMaxGiftRedeemsPerMinute, 20);
    const maxSpinsPerMinute = asNumber(config.mvp.antiFraudMaxSpinsPerMinute, 30);
    const cooldownMinutes = asNumber(config.mvp.antiFraudNewAccountCooldownMinutes, 10);
    const maxDevicesPerDay = asNumber(config.mvp.antiFraudMaxDevicesPerDay, 5);
    const anomalyMultiplier = asNumber(config.mvp.antiFraudTopupAnomalyMultiplier, 3);
    const allowedCountries = parseCountries((config.mvp.antiFraudAllowedCountries as string) || 'RU');
    const manualReviewRiskScore = asNumber(config.mvp.antiFraudManualReviewRiskScore, 60);
    const rejectRiskScore = asNumber(config.mvp.antiFraudRejectRiskScore, 80);
    const autoBlockRiskScore = asNumber(config.mvp.antiFraudAutoBlockRiskScore, 90);

    const country = (getHeader(event, 'x-geo-country') || '').toUpperCase();
    const ipAddress = safeGetRequestIp(event);
    const userAgent = getHeader(event, 'user-agent') || '';
    const deviceFingerprint = (getHeader(event, 'x-device-fingerprint') || userAgent || '').trim();

    if (input.action === 'WALLET_TOPUP' && Number.isFinite(input.topupAmountMinor)) {
      const amountMinor = Number(input.topupAmountMinor);
      signals.push({
        code: 'topup_amount',
        score: 0,
        severity: 'low',
        message: 'Topup amount captured for anomaly analysis',
        metadata: {
          amountMinor,
        },
      });

      if (maxTopupMinor > 0 && amountMinor > maxTopupMinor) {
        signals.push({
          code: 'topup_amount_too_large',
          score: 95,
          severity: 'high',
          message: `Topup amount exceeds configured max (${maxTopupMinor})`,
          metadata: {
            amountMinor,
            maxTopupMinor,
          },
        });
      }

      const avgTopup = await getAverageTopupAmountMinor(input.userId, usePrisma);
      if (avgTopup && avgTopup > 0 && amountMinor > avgTopup * anomalyMultiplier) {
        signals.push({
          code: 'topup_amount_anomaly',
          score: 70,
          severity: 'medium',
          message: 'Topup amount is anomalously higher than user baseline',
          metadata: {
            amountMinor,
            avgTopup,
            anomalyMultiplier,
          },
        });
      }
    }

    if (input.action === 'SPIN_EXECUTE' && Number.isFinite(input.spinItemsCount)) {
      const spinItemsCount = Number(input.spinItemsCount);
      if (maxSpinItems > 0 && spinItemsCount > maxSpinItems) {
        signals.push({
          code: 'spin_items_limit_exceeded',
          score: 90,
          severity: 'high',
          message: `Spin items exceed configured max (${maxSpinItems})`,
          metadata: {
            spinItemsCount,
            maxSpinItems,
          },
        });
      }

      const spinVelocity = await recordVelocityAndCount({
        action: input.action,
        userId: input.userId,
        windowMs: oneMinuteMs,
      });
      if (maxSpinsPerMinute > 0 && spinVelocity > maxSpinsPerMinute) {
        signals.push({
          code: 'spin_velocity_exceeded',
          score: 88,
          severity: 'high',
          message: `Spin velocity exceeded (${spinVelocity}/${maxSpinsPerMinute} per minute)`,
          metadata: {
            spinVelocity,
            maxSpinsPerMinute,
          },
        });
      }
    }

    if (input.action === 'GIFT_REDEEM') {
      const giftVelocity = await recordVelocityAndCount({
        action: input.action,
        userId: input.userId,
        windowMs: oneMinuteMs,
      });
      if (maxGiftRedeemsPerMinute > 0 && giftVelocity > maxGiftRedeemsPerMinute) {
        signals.push({
          code: 'gift_redeem_rate_limit',
          score: 85,
          severity: 'high',
          message: `Gift redeem velocity exceeded (${giftVelocity}/${maxGiftRedeemsPerMinute} per minute)`,
          metadata: {
            giftVelocity,
            maxGiftRedeemsPerMinute,
          },
        });
      }
    }

    if (country && allowedCountries.size > 0 && !allowedCountries.has(country)) {
      signals.push({
        code: 'ip_geo_country_mismatch',
        score: 55,
        severity: 'medium',
        message: `Request country ${country} is outside allowed list`,
        metadata: {
          country,
          allowedCountries: Array.from(allowedCountries),
        },
      });
    }

    if (deviceFingerprint) {
      const devicesCount = await recordDeviceAndCount(input.userId, deviceFingerprint);
      if (maxDevicesPerDay > 0 && devicesCount > maxDevicesPerDay) {
        signals.push({
          code: 'device_fingerprint_rotation',
          score: 65,
          severity: 'medium',
          message: `Too many devices for one account in 24h (${devicesCount})`,
          metadata: {
            devicesCount,
            maxDevicesPerDay,
          },
        });
      }
    }

    const user = await repository.findUserById(input.userId);
    if (user && input.action !== 'GIFT_REDEEM') {
      const accountAgeMs = Date.now() - new Date(user.createdAt).getTime();
      const cooldownMs = cooldownMinutes * oneMinuteMs;
      if (cooldownMinutes > 0 && accountAgeMs >= 0 && accountAgeMs < cooldownMs) {
        const cooldownScore = Math.max(
          40,
          Math.min(manualReviewRiskScore, rejectRiskScore - 1),
        );
        signals.push({
          code: 'new_account_cooldown',
          score: cooldownScore,
          severity: 'medium',
          message: 'New account cooldown is active',
          metadata: {
            accountAgeMs,
            cooldownMs,
          },
        });
      }
    }

    const riskScore = Math.min(100, signals.reduce((acc, signal) => acc + signal.score, 0));
    const normalizedSignals = signals.map((signal) => ({
      ...signal,
      severity: signal.severity ?? severityByScore(signal.score),
    }));
    const primarySignal = normalizedSignals
      .slice()
      .sort((left, right) => right.score - left.score)[0];

    const shouldBlockAccount = riskScore >= autoBlockRiskScore;
    const allowed = riskScore < rejectRiskScore;
    const reason = !allowed
      ? primarySignal?.code ?? 'RISK_REJECTED'
      : normalizedSignals.length > 0
        ? 'PASSED_WITH_SIGNALS'
        : 'PASSED';

    return {
      allowed,
      reason,
      riskScore,
      shouldBlockAccount,
      signals: normalizedSignals,
    };
  },
};
