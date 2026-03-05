export default defineEventHandler(() => {
  const providerMode = process.env.AUTH_PROVIDER ?? 'mock';
  const hasGoogle = (process.env.OAUTH_GOOGLE_CLIENT_ID ?? '').length > 0
    && (process.env.OAUTH_GOOGLE_CLIENT_SECRET ?? '').length > 0;
  const hasGithub = (process.env.OAUTH_GITHUB_CLIENT_ID ?? '').length > 0
    && (process.env.OAUTH_GITHUB_CLIENT_SECRET ?? '').length > 0;

  return {
    mode: providerMode,
    providers: [
      { id: 'google', enabled: providerMode === 'mock' || hasGoogle, required: true },
      { id: 'github', enabled: providerMode === 'mock' || hasGithub, required: true },
      { id: 'yandex', enabled: false, required: false },
      { id: 'telegram', enabled: false, required: false },
    ],
  };
});
