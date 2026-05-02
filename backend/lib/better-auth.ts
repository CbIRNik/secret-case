function hasOAuthCredentials(clientId: string, clientSecret: string) {
  return clientId.length > 0 && clientSecret.length > 0;
}

export function isBetterAuthEnabled() {
  return process.env.AUTH_PROVIDER === 'better-auth';
}

type BetterAuthInstance = {
  handler(request: Request): Promise<Response>;
  api: {
    getSession(input: { headers: Headers }): Promise<{ user?: { id?: string } } | null>;
  };
};

let authInstance: BetterAuthInstance | null = null;

export async function getBetterAuth() {
  if (!isBetterAuthEnabled()) {
    return null;
  }

  if (authInstance) {
    return authInstance;
  }

  const [{ betterAuth }, { prismaAdapter }, { getPrismaClient }] = await Promise.all([
    import('better-auth'),
    import('better-auth/adapters/prisma'),
    import('./persistence/prisma-client'),
  ]);

  const googleClientId = process.env.OAUTH_GOOGLE_CLIENT_ID ?? '';
  const googleClientSecret = process.env.OAUTH_GOOGLE_CLIENT_SECRET ?? '';
  const githubClientId = process.env.OAUTH_GITHUB_CLIENT_ID ?? '';
  const githubClientSecret = process.env.OAUTH_GITHUB_CLIENT_SECRET ?? '';
  const yandexClientId = process.env.OAUTH_YANDEX_CLIENT_ID ?? '';
  const yandexClientSecret = process.env.OAUTH_YANDEX_CLIENT_SECRET ?? '';
  const telegramBotToken = process.env.TELEGRAM_BOT_TOKEN ?? '';

  const socialProviders: Record<string, { clientId: string; clientSecret: string }> = {};
  if (hasOAuthCredentials(googleClientId, googleClientSecret)) {
    socialProviders.google = {
      clientId: googleClientId,
      clientSecret: googleClientSecret,
    };
  }
  if (hasOAuthCredentials(githubClientId, githubClientSecret)) {
    socialProviders.github = {
      clientId: githubClientId,
      clientSecret: githubClientSecret,
    };
  }
  if (hasOAuthCredentials(yandexClientId, yandexClientSecret)) {
    socialProviders.yandex = {
      clientId: yandexClientId,
      clientSecret: yandexClientSecret,
    };
  }
  // Telegram uses a bot token / login widget rather than a traditional OAuth2 client
  // Better Auth may accept a custom provider configuration; expose a minimal config when bot token is present.
  if (telegramBotToken.length > 0) {
    socialProviders.telegram = {
      clientId: telegramBotToken,
      clientSecret: '',
    };
  }

  const authSecret = process.env.BETTER_AUTH_SECRET ?? 'replace-me-with-32-char-secret';
    if (process.env.NODE_ENV === 'production' && authSecret === 'replace-me-with-32-char-secret') {
      throw new Error('BETTER_AUTH_SECRET must be set in production');
    }

    authInstance = betterAuth({
      basePath: '/api/auth',
      baseURL: process.env.BETTER_AUTH_URL,
      secret: authSecret,
      trustedOrigins: [process.env.BETTER_AUTH_URL].filter((value): value is string => Boolean(value)),
      database: prismaAdapter(getPrismaClient(), {
        provider: 'postgresql',
      }),
      socialProviders,
    user: {
      modelName: 'User',
      fields: {
        emailVerified: 'emailVerified',
      },
    },
    session: {
      modelName: 'AuthSession',
    },
    account: {
      modelName: 'AuthAccount',
      fields: {
        accountId: 'providerAccountId',
        providerId: 'provider',
      },
    },
    verification: {
      modelName: 'AuthVerification',
    },
  });

  return authInstance as BetterAuthInstance;
}
