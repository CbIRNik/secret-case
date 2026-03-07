import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  recordVelocityAndCount: vi.fn(),
  recordDeviceAndCount: vi.fn(),
  getAverageTopupAmountMinor: vi.fn(),
  getPersistenceRepository: vi.fn(),
}));

vi.mock('~~/server/lib/anti-fraud/signals-store', () => ({
  recordVelocityAndCount: mocks.recordVelocityAndCount,
  recordDeviceAndCount: mocks.recordDeviceAndCount,
  getAverageTopupAmountMinor: mocks.getAverageTopupAmountMinor,
}));

vi.mock('~~/server/lib/persistence', () => ({
  getPersistenceRepository: mocks.getPersistenceRepository,
}));

function createEvent(headers: Record<string, string> = {}) {
  return {
    context: {
      clientAddress: '127.0.0.1',
    },
    node: {
      req: { headers, socket: { remoteAddress: '127.0.0.1' } },
      res: { statusCode: 200 },
    },
  } as any;
}

describe('anti-fraud engine', () => {
  beforeEach(() => {
    mocks.recordVelocityAndCount.mockResolvedValue(1);
    mocks.recordDeviceAndCount.mockResolvedValue(1);
    mocks.getAverageTopupAmountMinor.mockResolvedValue(1000);
    mocks.getPersistenceRepository.mockReturnValue({
      findUserById: vi.fn().mockResolvedValue({ createdAt: new Date(Date.now() - 3600_000).toISOString() }),
    });
  });

  it('rejects too large topup amount', async () => {
    (globalThis as any).useRuntimeConfig = () => ({
      mvp: {
        antiFraudEnabled: 'true',
        antiFraudMaxTopupMinor: '1000',
        antiFraudMaxSpinItems: '10',
        antiFraudMaxGiftRedeemsPerMinute: '5',
        antiFraudMaxSpinsPerMinute: '30',
        antiFraudNewAccountCooldownMinutes: '0',
        antiFraudMaxDevicesPerDay: '5',
        antiFraudTopupAnomalyMultiplier: '3',
        antiFraudAllowedCountries: 'RU',
        antiFraudRejectRiskScore: '80',
        antiFraudAutoBlockRiskScore: '90',
        persistenceDriver: 'memory',
      },
    });

    const { antiFraudEngine } = await import('../../server/lib/anti-fraud/engine');
    const result = await antiFraudEngine.evaluate(createEvent(), {
      action: 'WALLET_TOPUP',
      userId: 'u1',
      topupAmountMinor: 5000,
    });

    expect(result.allowed).toBe(false);
    expect(result.signals.some((signal) => signal.code === 'topup_amount_too_large')).toBe(true);
  });

  it('blocks on gift redeem velocity', async () => {
    mocks.recordVelocityAndCount.mockResolvedValue(10);
    (globalThis as any).useRuntimeConfig = () => ({
      mvp: {
        antiFraudEnabled: 'true',
        antiFraudMaxTopupMinor: '1000',
        antiFraudMaxSpinItems: '10',
        antiFraudMaxGiftRedeemsPerMinute: '1',
        antiFraudMaxSpinsPerMinute: '30',
        antiFraudNewAccountCooldownMinutes: '0',
        antiFraudMaxDevicesPerDay: '5',
        antiFraudTopupAnomalyMultiplier: '3',
        antiFraudAllowedCountries: 'RU',
        antiFraudRejectRiskScore: '80',
        antiFraudAutoBlockRiskScore: '90',
        persistenceDriver: 'memory',
      },
    });

    const { antiFraudEngine } = await import('../../server/lib/anti-fraud/engine');
    const result = await antiFraudEngine.evaluate(createEvent(), {
      action: 'GIFT_REDEEM',
      userId: 'u2',
    });

    expect(result.allowed).toBe(false);
    expect(result.reason).toBe('gift_redeem_rate_limit');
  });
});
