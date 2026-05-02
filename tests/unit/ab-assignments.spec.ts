import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { H3Event } from 'h3';

const mocks = vi.hoisted(() => ({
  getCookie: vi.fn(),
  setCookie: vi.fn(),
}));

vi.mock('h3', async () => {
  const actual = await vi.importActual<typeof import('h3')>('h3');
  return {
    ...actual,
    getCookie: mocks.getCookie,
    setCookie: mocks.setCookie,
  };
});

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

describe('ab assignments', () => {
  beforeEach(() => {
    mocks.getCookie.mockImplementation((event: H3Event, name: string) => {
      return (event.context as Record<string, any>).__cookies?.[name];
    });
    mocks.setCookie.mockImplementation((event: H3Event, name: string, value: string) => {
      const context = event.context as Record<string, any>;
      context.__cookies ??= {};
      context.__cookies[name] = value;
    });
  });

  it('stores and restores assignment across requests', async () => {
    const { getStoredAbAssignment, storeAbAssignment } = await import('../../backend/lib/ab/assignments');
    const event = createEvent();

    storeAbAssignment(event, {
      flagKey: 'spin_animation_variant',
      userId: 'user-1',
      token: 'token-a',
      decisionId: 'decision-a',
      experimentKey: 'exp-a',
      variantKey: 'variant-a',
    });

    const nextEvent = createEvent((event.context as Record<string, any>).__cookies);
    const restored = getStoredAbAssignment(nextEvent, {
      flagKey: 'spin_animation_variant',
      userId: 'user-1',
    });

    expect(restored).toMatchObject({
      flagKey: 'spin_animation_variant',
      userId: 'user-1',
      token: 'token-a',
      decisionId: 'decision-a',
      experimentKey: 'exp-a',
      variantKey: 'variant-a',
    });
    expect(restored?.updatedAt).toBeTypeOf('string');
    expect(restored?.exposedAt).toBeNull();
  });

  it('preserves exposure for the same token and resets it for a new token', async () => {
    const { getStoredAbAssignment, markAbAssignmentExposed, storeAbAssignment } = await import('../../backend/lib/ab/assignments');
    const event = createEvent();

    storeAbAssignment(event, {
      flagKey: 'promo_badge_variant',
      userId: 'user-2',
      token: 'token-a',
      decisionId: 'decision-a',
      experimentKey: 'exp-a',
      variantKey: 'variant-a',
    });
    markAbAssignmentExposed(event, {
      flagKey: 'promo_badge_variant',
      userId: 'user-2',
      exposedAt: '2026-03-27T12:00:00.000Z',
    });

    storeAbAssignment(event, {
      flagKey: 'promo_badge_variant',
      userId: 'user-2',
      token: 'token-a',
      decisionId: 'decision-a',
      experimentKey: 'exp-a',
      variantKey: 'variant-a',
    });

    let stored = getStoredAbAssignment(event, {
      flagKey: 'promo_badge_variant',
      userId: 'user-2',
    });
    expect(stored?.exposedAt).toBe('2026-03-27T12:00:00.000Z');

    storeAbAssignment(event, {
      flagKey: 'promo_badge_variant',
      userId: 'user-2',
      token: 'token-b',
      decisionId: 'decision-b',
      experimentKey: 'exp-b',
      variantKey: 'variant-b',
    });

    stored = getStoredAbAssignment(event, {
      flagKey: 'promo_badge_variant',
      userId: 'user-2',
    });

    expect(stored).toMatchObject({
      token: 'token-b',
      decisionId: 'decision-b',
      experimentKey: 'exp-b',
      variantKey: 'variant-b',
      exposedAt: null,
    });
  });
});
