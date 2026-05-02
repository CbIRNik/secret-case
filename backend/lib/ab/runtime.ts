import type { H3Event } from 'h3';

export function getAbPlatformBaseUrl(event?: H3Event): string {
  if (process.env.AB_PLATFORM_BASE_URL) {
    return process.env.AB_PLATFORM_BASE_URL;
  }

  const runtimeConfig = event ? useRuntimeConfig(event) : (useRuntimeConfig() as ReturnType<typeof useRuntimeConfig>);
  return (runtimeConfig?.abPlatformBaseUrl
    ?? runtimeConfig?.public?.abPlatformBaseUrl
    ?? '') as string;
}

export function isAbPlatformEnabled(event?: H3Event): boolean {
  if (process.env.AB_PLATFORM_ENABLED) {
    return process.env.AB_PLATFORM_ENABLED === 'true';
  }

  const runtimeConfig = event ? useRuntimeConfig(event) : (useRuntimeConfig() as ReturnType<typeof useRuntimeConfig>);
  const value = runtimeConfig?.abPlatformEnabled
    ?? runtimeConfig?.public?.abPlatformEnabled
    ?? 'false';
  return value === 'true';
}
