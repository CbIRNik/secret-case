import type { H3Event } from 'h3';
import type { AbFlagsAdapter } from './contract';
import { mockAbFlagsAdapter } from './mock-adapter';
import { createPlatformAdapter } from './platform-adapter';
import { isAbPlatformEnabled } from './runtime';

let cachedAdapter: AbFlagsAdapter | null = null;

export function getAbFlagsAdapter(event?: H3Event): AbFlagsAdapter {
  if (event && isAbPlatformEnabled(event)) {
    return createPlatformAdapter(event);
  }

  if (!cachedAdapter) {
    cachedAdapter = mockAbFlagsAdapter;
  }
  return cachedAdapter;
}
