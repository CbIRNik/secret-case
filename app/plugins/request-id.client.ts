export default defineNuxtPlugin(() => {
  // Monkeypatch fetch to include X-Request-Id header from browser
  if (!process.client) return {};
  const orig = window.fetch.bind(window);
  function genUUID() {
    if (crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }
  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
  // @ts-ignore
  window.fetch = (input: RequestInfo, init?: RequestInit) => {
    const headers = new Headers(init?.headers || {});
    if (!headers.has('x-request-id')) headers.set('x-request-id', genUUID());
    const newInit = { ...init, headers } as RequestInit;
    return orig(input, newInit);
  };
  return {};
});
