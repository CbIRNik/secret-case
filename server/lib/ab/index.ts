import type { H3Event } from 'h3';
import type { AbFlagsAdapter } from './contract';
import { mockAbFlagsAdapter } from './mock-adapter';

let cachedAdapter: AbFlagsAdapter | null = null;

export function getAbFlagsAdapter(_event: H3Event): AbFlagsAdapter {
  if (!cachedAdapter) {
    cachedAdapter = mockAbFlagsAdapter;
  }
  return cachedAdapter;
}
