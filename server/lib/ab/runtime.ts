import type { H3Event } from 'h3';

export function getAbPlatformBaseUrl(event?: H3Event): string {
  const runtimeConfig = event ? useRuntimeConfig(event) : (useRuntimeConfig() as ReturnType<typeof useRuntimeConfig>);
  return (process.env.AB_PLATFORM_BASE_URL
    ?? runtimeConfig?.abPlatformBaseUrl
    ?? runtimeConfig?.public?.abPlatformBaseUrl
    ?? '') as string;
}

export function isAbPlatformEnabled(event?: H3Event): boolean {
  const runtimeConfig = event ? useRuntimeConfig(event) : (useRuntimeConfig() as ReturnType<typeof useRuntimeConfig>);
  const value = process.env.AB_PLATFORM_ENABLED
    ?? runtimeConfig?.abPlatformEnabled
    ?? runtimeConfig?.public?.abPlatformEnabled
    ?? 'false';
  return value === 'true';
}
