import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { H3Event } from 'h3';

const mocks = vi.hoisted(() => ({
  getCookie: vi.fn(),
  setCookie: vi.fn(),
  decide: vi.fn(),
  trackEvent: vi.fn(),
}));

vi.mock('h3', async () => {
  const actual = await vi.importActual<typeof import('h3')>('h3');
  return {
    ...actual,
    getCookie: mocks.getCookie,
    setCookie: mocks.setCookie,
  };
});

vi.mock('../../backend/lib/ab/service', () => ({
  createServerAbTestService: () => ({
    decide: mocks.decide,
    trackEvent: mocks.trackEvent,
  }),
}));

vi.mock('../../backend/lib/ab/runtime', () => ({
  isAbPlatformEnabled: () => true,
}));

function createEvent(cookies: Record<string, string> = {}) {
  return {
    context: {
      __cookies: { ...cookies },
    },
    node: {
      req: { headers: {} },
      res: {},
    },
  } as unknown as H3Event;
}

describe('ab tracking', () => {
  beforeEach(() => {
    mocks.getCookie.mockImplementation((event: H3Event, name: string) => {
      return (event.context as Record<string, any>).__cookies?.[name];
    });
    mocks.setCookie.mockImplementation((event: H3Event, name: string, value: string) => {
      const context = event.context as Record<string, any>;
      context.__cookies ??= {};
      context.__cookies[name] = value;
    });
    mocks.decide.mockReset();
    mocks.trackEvent.mockReset();
  });

  it('reuses stored assignment and emits exposure only once', async () => {
    const { storeAbAssignment } = await import('../../backend/lib/ab/assignments');
    const { trackAbEvent } = await import('../../backend/lib/ab/tracking');
    const event = createEvent();

    storeAbAssignment(event, {
      flagKey: 'spin_animation_variant',
      userId: 'user-1',
      token: 'token-a',
      decisionId: 'decision-a',
      experimentKey: 'exp-a',
      variantKey: 'variant-a',
    });

    await trackAbEvent(event, {
      eventTypeKey: 'spin_completed',
      userId: 'user-1',
      props: {
        spinId: 'spin-1',
      },
    });

    expect(mocks.decide).not.toHaveBeenCalled();
    expect(mocks.trackEvent).toHaveBeenCalledTimes(2);
    expect(mocks.trackEvent).toHaveBeenNthCalledWith(1, {
      eventTypeKey: 'spin_animation_variant_exposure',
      userId: 'user-1',
      decisionId: 'decision-a',
      token: 'token-a',
      props: {
        flagKey: 'spin_animation_variant',
        experimentKey: 'exp-a',
        variantKey: 'variant-a',
      },
    });
    expect(mocks.trackEvent).toHaveBeenNthCalledWith(2, {
      eventTypeKey: 'spin_completed',
      userId: 'user-1',
      decisionId: 'decision-a',
      token: 'token-a',
      props: {
        spinId: 'spin-1',
      },
    });

    mocks.trackEvent.mockClear();

    const nextEvent = createEvent((event.context as Record<string, any>).__cookies);
    await trackAbEvent(nextEvent, {
      eventTypeKey: 'spin_completed',
      userId: 'user-1',
      props: {
        spinId: 'spin-2',
      },
    });

    expect(mocks.decide).not.toHaveBeenCalled();
    expect(mocks.trackEvent).toHaveBeenCalledTimes(1);
    expect(mocks.trackEvent).toHaveBeenCalledWith({
      eventTypeKey: 'spin_completed',
      userId: 'user-1',
      decisionId: 'decision-a',
      token: 'token-a',
      props: {
        spinId: 'spin-2',
      },
    });
  });

  it('decides and stores assignment when none exists', async () => {
    const { getStoredAbAssignment } = await import('../../backend/lib/ab/assignments');
    const { trackAbEvent } = await import('../../backend/lib/ab/tracking');
    const event = createEvent();

    mocks.decide.mockResolvedValue({
      token: 'token-b',
      decisionId: 'decision-b',
      experimentKey: 'exp-b',
      variantKey: 'variant-b',
      value: { s: 'variant-b' },
    });

    await trackAbEvent(event, {
      eventTypeKey: 'promo_applied',
      userId: 'user-2',
      props: {
        code: 'PROMO10',
      },
    });

    expect(mocks.decide).toHaveBeenCalledWith({
      flag_key: 'promo_badge_variant',
      user_id: 'user-2',
    });
    expect(mocks.trackEvent).toHaveBeenCalledTimes(2);
    expect(mocks.trackEvent).toHaveBeenNthCalledWith(1, {
      eventTypeKey: 'promo_badge_variant_exposure',
      userId: 'user-2',
      decisionId: 'decision-b',
      token: 'token-b',
      props: {
        flagKey: 'promo_badge_variant',
        experimentKey: 'exp-b',
        variantKey: 'variant-b',
      },
    });
    expect(mocks.trackEvent).toHaveBeenNthCalledWith(2, {
      eventTypeKey: 'promo_applied',
      userId: 'user-2',
      decisionId: 'decision-b',
      token: 'token-b',
      props: {
        code: 'PROMO10',
      },
    });

    expect(getStoredAbAssignment(event, {
      flagKey: 'promo_badge_variant',
      userId: 'user-2',
    })).toMatchObject({
      token: 'token-b',
      decisionId: 'decision-b',
      experimentKey: 'exp-b',
      variantKey: 'variant-b',
    });
  });
});
