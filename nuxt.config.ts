import tailwindcss from "@tailwindcss/vite";

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  runtimeConfig: {
    mvp: {
      persistenceDriver: process.env.MVP_PERSISTENCE_DRIVER ?? 'memory',
      authProvider: process.env.AUTH_PROVIDER ?? 'mock',
      betterAuthUrl: process.env.BETTER_AUTH_URL ?? 'http://localhost:3000',
      betterAuthSecret: process.env.BETTER_AUTH_SECRET ?? 'replace-me-with-32-char-secret',
      oauthGoogleClientId: process.env.OAUTH_GOOGLE_CLIENT_ID ?? '',
      oauthGoogleClientSecret: process.env.OAUTH_GOOGLE_CLIENT_SECRET ?? '',
      oauthGithubClientId: process.env.OAUTH_GITHUB_CLIENT_ID ?? '',
      oauthGithubClientSecret: process.env.OAUTH_GITHUB_CLIENT_SECRET ?? '',
      walletStartBonusBerries: process.env.WALLET_START_BONUS_BERRIES ?? '50',
      walletBerriesRate: process.env.WALLET_BERRIES_RATE ?? '10',
      spinCaseCommissionBerries: process.env.SPIN_CASE_COMMISSION_BERRIES ?? '15',
      topupLimitsEnabled: process.env.TOPUP_LIMITS_ENABLED ?? 'false',
      topupMinMoneyMinor: process.env.TOPUP_MIN_MONEY_MINOR ?? '1000',
      topupMaxMoneyMinor: process.env.TOPUP_MAX_MONEY_MINOR ?? '-1',
    },
    public: {
      authProvider: process.env.AUTH_PROVIDER ?? 'mock',
    },
  },
  vite: {
    plugins: [tailwindcss()]
  },
  css: ['~/assets/css/main.css'],
  modules: ['@pinia/nuxt', '@vueuse/nuxt', 'shadcn-nuxt'],
})
