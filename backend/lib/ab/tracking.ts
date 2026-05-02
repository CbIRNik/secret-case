import type { H3Event } from 'h3';
import { getStoredAbAssignment, markAbAssignmentExposed, storeAbAssignment } from './assignments';
import { AB_EXPOSURE_EVENT_BY_FLAG, AB_TRACKED_EVENT_FLAG_MAP } from './constants';
import { createServerAbTestService } from './service';
import { isAbPlatformEnabled } from './runtime';

async function ensureExposureTracked(
  event: H3Event,
  payload: {
    flagKey: string;
    userId: string;
    service: ReturnType<typeof createServerAbTestService>;
  },
) {
  const eventTypeKey = AB_EXPOSURE_EVENT_BY_FLAG[payload.flagKey as keyof typeof AB_EXPOSURE_EVENT_BY_FLAG];
  if (!eventTypeKey) {
    return;
  }

  const assignment = getStoredAbAssignment(event, {
    flagKey: payload.flagKey,
    userId: payload.userId,
  });

  if (!assignment || assignment.exposedAt) {
    return;
  }

  await payload.service.trackEvent({
    eventTypeKey,
    userId: payload.userId,
    decisionId: assignment.decisionId,
    token: assignment.token,
    props: {
      flagKey: payload.flagKey,
      experimentKey: assignment.experimentKey,
      variantKey: assignment.variantKey,
    },
  });

  markAbAssignmentExposed(event, {
    flagKey: payload.flagKey,
    userId: payload.userId,
  });
}

export async function trackAbExposure(
  event: H3Event,
  payload: {
    flagKey: string;
    userId: string;
  },
): Promise<void> {
  if (!isAbPlatformEnabled(event)) {
    return;
  }

  try {
    const service = createServerAbTestService(event);
    await ensureExposureTracked(event, {
      flagKey: payload.flagKey,
      userId: payload.userId,
      service,
    });
  } catch {
    // Exposure tracking must not break page delivery.
  }
}

export async function trackAbEvent(
  event: H3Event,
  payload: {
    eventTypeKey: keyof typeof AB_TRACKED_EVENT_FLAG_MAP;
    userId: string;
    props?: Record<string, unknown>;
  },
): Promise<void> {
  if (!isAbPlatformEnabled(event)) {
    return;
  }

  try {
    const service = createServerAbTestService(event);
    const flagKey = AB_TRACKED_EVENT_FLAG_MAP[payload.eventTypeKey];
    let assignment = getStoredAbAssignment(event, {
      flagKey,
      userId: payload.userId,
    });

    if (!assignment) {
      const decision = await service.decide({
        flag_key: flagKey,
        user_id: payload.userId,
      });

      assignment = storeAbAssignment(event, {
        flagKey,
        userId: payload.userId,
        token: decision.token,
        decisionId: decision.decisionId,
        experimentKey: decision.experimentKey,
        variantKey: decision.variantKey,
      });
    }

    await ensureExposureTracked(event, {
      flagKey,
      userId: payload.userId,
      service,
    });

    await service.trackEvent({
      eventTypeKey: payload.eventTypeKey,
      userId: payload.userId,
      decisionId: assignment.decisionId,
      token: assignment.token,
      props: payload.props,
    });
  } catch {
    // AB event tracking must not break primary business flow.
  }
}
