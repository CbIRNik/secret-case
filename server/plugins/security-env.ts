import { createError } from 'h3';

const warned = new Set<string>();

function warnOnce(message: string) {
  if (warned.has(message)) {
    return;
  }
  warned.add(message);
  console.warn(`[security] ${message}`);
}

export default defineNitroPlugin(() => {
  const runtime = useRuntimeConfig();
  const authProvider = String(runtime.mvp?.authProvider ?? 'mock');
  const betterAuthSecret = String(runtime.mvp?.betterAuthSecret ?? '');

  if (authProvider === 'better-auth') {
    if (betterAuthSecret.length < 32) {
      throw createError({
        statusCode: 500,
        statusMessage: 'BETTER_AUTH_SECRET must be set and at least 32 chars long',
      });
    }
    if (betterAuthSecret.includes('replace-me')) {
      throw createError({
        statusCode: 500,
        statusMessage: 'BETTER_AUTH_SECRET uses insecure placeholder value',
      });
    }
  } else if (betterAuthSecret.length > 0 && betterAuthSecret.length < 32) {
    warnOnce('BETTER_AUTH_SECRET is shorter than 32 chars; increase length before production');
  }
});
