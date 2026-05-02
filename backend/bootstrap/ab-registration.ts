import { ABPlatformApi } from '~~/integrations/ab-platform';
import { ABTestService } from '~~/core/services/ABTestService';
import { AB_EVENT_TYPES, AB_FLAGS, AB_METRIC_DEFINITIONS } from '~~/backend/lib/ab/constants';
import { isAbPlatformEnabled } from '~~/backend/lib/ab/runtime';

const AB_BOOTSTRAP_KEY = '__ab_registration_done__';

export default defineNitroPlugin(async () => {
  if (!isAbPlatformEnabled()) {
    return;
  }

  const runtimeConfig = useRuntimeConfig();
  const shouldRegister = (process.env.AB_REGISTER_ON_STARTUP
    ?? runtimeConfig.abRegisterOnStartup
    ?? 'false') === 'true';

  if (!shouldRegister || (globalThis as Record<string, unknown>)[AB_BOOTSTRAP_KEY]) {
    return;
  }

  const service = new ABTestService(new ABPlatformApi('/api/ab'));

  for (const flag of AB_FLAGS) {
    try {
      await service.createFlag({
        key: flag.key,
        value_type: flag.value_type,
        default_value: flag.default_value,
        description: flag.description,
      });
    } catch {
      // ignore already exists / non-critical bootstrap failures
    }
  }

  for (const eventType of AB_EVENT_TYPES) {
    try {
      await service.upsertEventType({
        key: eventType.key,
        flagKey: eventType.flag_key,
        name: eventType.name,
        description: eventType.description,
        requiresExposure: eventType.requires_exposure,
        requiredProps: [...eventType.required_props],
      });
    } catch {
      // ignore already exists / non-critical bootstrap failures
    }
  }

  for (const metric of AB_METRIC_DEFINITIONS) {
    try {
      const denominatorEventTypeKey =
        'denominator_event_type_key' in metric ? metric.denominator_event_type_key : undefined;
      await service.upsertMetricDefinition({
        key: metric.key,
        name: metric.name,
        formula_type: metric.formula_type,
        aggregation_unit: metric.aggregation_unit,
        numerator_event_type_key: metric.numerator_event_type_key,
        ...(denominatorEventTypeKey
          ? { denominator_event_type_key: denominatorEventTypeKey }
          : {}),
        requires_exposure: metric.requires_exposure,
      });
    } catch {
      // ignore already exists / non-critical bootstrap failures
    }
  }

  (globalThis as Record<string, unknown>)[AB_BOOTSTRAP_KEY] = true;
});
