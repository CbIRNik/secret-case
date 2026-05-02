import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { H3Event } from 'h3';
import { createPersistenceRepositoryMock } from './helpers/persistence-repository';

const mocks = vi.hoisted(() => ({
  recordVelocityAndCount: vi.fn(),
  recordDeviceAndCount: vi.fn(),
  getAverageTopupAmountMinor: vi.fn(),
  logAntiFraudEvent: vi.fn(),
  getPersistenceRepository: vi.fn(),
  isPrismaPersistence: vi.fn(),
}));

vi.mock('~~/backend/lib/anti-fraud/signals-store', () => ({
  recordVelocityAndCount: mocks.recordVelocityAndCount,
  recordDeviceAndCount: mocks.recordDeviceAndCount,
  getAverageTopupAmountMinor: mocks.getAverageTopupAmountMinor,
  logAntiFraudEvent: mocks.logAntiFraudEvent,
}));

vi.mock('~~/backend/lib/persistence', () => ({
  getPersistenceRepository: mocks.getPersistenceRepository,
  isPrismaPersistence: mocks.isPrismaPersistence,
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
  } as unknown as H3Event;
}

function setRuntimeConfig() {
  Reflect.set(globalThis, 'useRuntimeConfig', () => ({
    mvp: {
      authProvider: 'mock',
      antiFraudEnabled: 'true',
      antiFraudMaxTopupMinor: '1000',
      antiFraudMaxSpinItems: '10',
      antiFraudMaxGiftRedeemsPerMinute: '5',
      antiFraudMaxSpinsPerMinute: '30',
      antiFraudNewAccountCooldownMinutes: '0',
      antiFraudMaxDevicesPerDay: '5',
      antiFraudTopupAnomalyMultiplier: '3',
      antiFraudAllowedCountries: 'RU',
      antiFraudManualReviewRiskScore: '60',
      antiFraudRejectRiskScore: '80',
      antiFraudAutoBlockRiskScore: '90',
      persistenceDriver: 'memory',
    },
  }));
}

describe('anti-fraud engine', () => {
  beforeEach(() => {
    delete process.env.MVP_PERSISTENCE_DRIVER;
    mocks.recordVelocityAndCount.mockResolvedValue(1);
    mocks.recordDeviceAndCount.mockResolvedValue(1);
    mocks.getAverageTopupAmountMinor.mockResolvedValue(1000);
    mocks.logAntiFraudEvent.mockResolvedValue(undefined);
    mocks.isPrismaPersistence.mockReturnValue(false);
    mocks.getPersistenceRepository.mockReturnValue(createPersistenceRepositoryMock({
      findUserById: vi.fn().mockResolvedValue({ createdAt: new Date(Date.now() - 3600_000).toISOString() }),
      blockUser: vi.fn().mockResolvedValue(undefined),
    }));
  });

  it('rejects too large topup amount', async () => {
    setRuntimeConfig();

    const { antiFraudEngine } = await import('../../backend/lib/anti-fraud/engine');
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
    Reflect.set(globalThis, 'useRuntimeConfig', () => ({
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
        antiFraudManualReviewRiskScore: '60',
        antiFraudRejectRiskScore: '80',
        antiFraudAutoBlockRiskScore: '90',
        persistenceDriver: 'memory',
      },
    }));

    const { antiFraudEngine } = await import('../../backend/lib/anti-fraud/engine');
    const result = await antiFraudEngine.evaluate(createEvent(), {
      action: 'GIFT_REDEEM',
      userId: 'u2',
    });

    expect(result.allowed).toBe(false);
    expect(result.reason).toBe('gift_redeem_rate_limit');
  });

  it('requires anti-fraud pass even when auth provider is mock', async () => {
    const { requireAntiFraudPass } = await import('../../backend/lib/anti-fraud');

    await expect(requireAntiFraudPass(createEvent({
      'x-antifraud-mock': 'reject',
    }), {
      action: 'SPIN_EXECUTE',
      userId: 'u3',
      spinItemsCount: 2,
    })).rejects.toMatchObject({
      statusCode: 429,
      statusMessage: 'Risk check failed',
    });
  });

  it('keeps new-account cooldown in manual-review range instead of hard reject', async () => {
    Reflect.set(globalThis, 'useRuntimeConfig', () => ({
      mvp: {
        antiFraudEnabled: 'true',
        antiFraudMaxTopupMinor: '1000',
        antiFraudMaxSpinItems: '10',
        antiFraudMaxGiftRedeemsPerMinute: '5',
        antiFraudMaxSpinsPerMinute: '30',
        antiFraudNewAccountCooldownMinutes: '10',
        antiFraudMaxDevicesPerDay: '5',
        antiFraudTopupAnomalyMultiplier: '3',
        antiFraudAllowedCountries: 'RU',
        antiFraudManualReviewRiskScore: '60',
        antiFraudRejectRiskScore: '80',
        antiFraudAutoBlockRiskScore: '90',
        persistenceDriver: 'memory',
      },
    }));
    mocks.getPersistenceRepository.mockReturnValue(createPersistenceRepositoryMock({
      findUserById: vi.fn().mockResolvedValue({ createdAt: new Date().toISOString() }),
      blockUser: vi.fn().mockResolvedValue(undefined),
    }));

    const { antiFraudEngine } = await import('../../backend/lib/anti-fraud/engine');
    const result = await antiFraudEngine.evaluate(createEvent(), {
      action: 'SPIN_EXECUTE',
      userId: 'u4',
      spinItemsCount: 2,
    });

    expect(result.allowed).toBe(true);
    expect(result.riskScore).toBe(60);
    expect(result.reason).toBe('PASSED_WITH_SIGNALS');
    expect(result.signals.some((signal) => signal.code === 'new_account_cooldown')).toBe(true);
  });
});
