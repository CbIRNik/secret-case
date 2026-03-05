import { createAuthClient } from 'better-auth/vue';

let authClientInstance: ReturnType<typeof createAuthClient> | null = null;

export function getAuthClient() {
  if (!import.meta.client) {
    return null;
  }

  if (!authClientInstance) {
    authClientInstance = createAuthClient({
      baseURL: `${window.location.origin}/api/auth`,
    });
  }

  return authClientInstance;
}
