import tailwindcss from "@tailwindcss/vite"

export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  devtools: { enabled: import.meta.dev },
  runtimeConfig: {
    mvp: {
      persistenceDriver: process.env.MVP_PERSISTENCE_DRIVER ?? "memory",
      authProvider: process.env.AUTH_PROVIDER ?? "mock",
      betterAuthUrl: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
      betterAuthSecret:
        process.env.BETTER_AUTH_SECRET ?? "replace-me-with-32-char-secret",
      oauthGoogleClientId: process.env.OAUTH_GOOGLE_CLIENT_ID ?? "",
      oauthGoogleClientSecret: process.env.OAUTH_GOOGLE_CLIENT_SECRET ?? "",
      oauthGithubClientId: process.env.OAUTH_GITHUB_CLIENT_ID ?? "",
      oauthGithubClientSecret: process.env.OAUTH_GITHUB_CLIENT_SECRET ?? "",
      storageProvider: process.env.STORAGE_PROVIDER ?? "local",
      storageLocalDir: process.env.STORAGE_LOCAL_DIR ?? ".data/uploads",
      s3Endpoint: process.env.S3_ENDPOINT ?? "",
      s3Region: process.env.S3_REGION ?? "us-east-1",
      s3Bucket: process.env.S3_BUCKET ?? "",
      s3AccessKeyId: process.env.S3_ACCESS_KEY_ID ?? "",
      s3SecretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
      s3ForcePathStyle: process.env.S3_FORCE_PATH_STYLE ?? "true",
      s3PublicBaseUrl: process.env.S3_PUBLIC_BASE_URL ?? "",
      walletStartBonusBerries: process.env.WALLET_START_BONUS_BERRIES ?? "50",
      walletBerriesRate: process.env.WALLET_BERRIES_RATE ?? "10",
      spinCaseCommissionBerries:
        process.env.SPIN_CASE_COMMISSION_BERRIES ?? "15",
      antiFraudEnabled: process.env.ANTI_FRAUD_ENABLED ?? "true",
      antiFraudMaxTopupMinor:
        process.env.ANTI_FRAUD_MAX_TOPUP_MINOR ?? "3000000",
      antiFraudMaxSpinItems: process.env.ANTI_FRAUD_MAX_SPIN_ITEMS ?? "20",
      antiFraudMaxGiftRedeemsPerMinute:
        process.env.ANTI_FRAUD_MAX_GIFT_REDEEMS_PER_MINUTE ?? "20",
      topupLimitsEnabled: process.env.TOPUP_LIMITS_ENABLED ?? "false",
      topupMinMoneyMinor: process.env.TOPUP_MIN_MONEY_MINOR ?? "1000",
      topupMaxMoneyMinor: process.env.TOPUP_MAX_MONEY_MINOR ?? "-1",
    },
    public: {
      authProvider: process.env.AUTH_PROVIDER ?? "mock",
    },
  },
  vite: {
    plugins: [tailwindcss() as any],
  },
  css: ["~/assets/css/main.css"],
  components: [
    {
      path: "~/components",
      extensions: ["vue"],
    },
  ],
  modules: ["@pinia/nuxt", "@vueuse/nuxt", "shadcn-nuxt"],
})
