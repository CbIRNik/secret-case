export default defineNuxtPlugin(() => {
  if (!process.client) return {};
  const orig = window.fetch.bind(window);

  function getCookieValue(name: string) {
    const pair = document.cookie
      .split(';')
      .map((item) => item.trim())
      .find((item) => item.startsWith(`${name}=`));
    return pair ? decodeURIComponent(pair.split('=').slice(1).join('=')) : '';
  }

  function isSafeMethod(method: string) {
    return ['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase());
  }

  function isSameOriginRequest(input: RequestInfo | URL) {
    const rawUrl = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;
    try {
      return new URL(rawUrl, window.location.origin).origin === window.location.origin;
    } catch {
      return false;
    }
  }

  function genUUID() {
    if (crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const headers = new Headers(init?.headers || {});
    if (!headers.has('x-request-id')) headers.set('x-request-id', genUUID());
    const method = (init?.method || 'GET').toUpperCase();
    if (!isSafeMethod(method) && isSameOriginRequest(input) && !headers.has('x-csrf-token')) {
      const csrfToken = getCookieValue('sb_csrf');
      if (csrfToken) {
        headers.set('x-csrf-token', csrfToken);
      }
    }
    const newInit = { ...init, headers } as RequestInit;
    return orig(input as RequestInfo, newInit);
  };
  return {};
});
