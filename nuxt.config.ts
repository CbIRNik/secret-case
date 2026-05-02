import tailwindcss from "@tailwindcss/vite"

const themeInitScript = `(function(){var d=document.documentElement;var m='system';try{var s=window.localStorage.getItem('spinberry-theme-mode');if(s==='light'||s==='dark'||s==='system'){m=s}}catch(_){ }var p=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;var dark=m==='dark'||(m==='system'&&p);d.classList.toggle('dark',dark);d.style.colorScheme=dark?'dark':'light';})();`
type NuxtVitePlugins = NonNullable<
  Exclude<NonNullable<Parameters<typeof defineNuxtConfig>[0]["vite"]>, undefined>["plugins"]
>
// `@tailwindcss/vite` and Nuxt resolve different Vite type instances, so we pin to Nuxt's plugin slot type here.
const tailwindVitePlugins = tailwindcss() as unknown as NuxtVitePlugins

export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  devtools: { enabled: import.meta.dev },
  nuxtElysia: {
    module: "~~/backend/elysia",
    path: "/api",
    treaty: true,
    treatyRequestHeaders: ["Cookie", "X-Request-Id"],
  },
  app: {
    head: {
      script: [
        {
          key: "theme-init",
          innerHTML: themeInitScript,
        },
      ],
    },
  },
  runtimeConfig: {
    sentryDsn: process.env.SENTRY_DSN ?? "",
    mvp: {
      persistenceDriver: process.env.MVP_PERSISTENCE_DRIVER ?? "memory",
      authProvider: process.env.AUTH_PROVIDER ?? "mock",
      abPlatformEnabled: process.env.AB_PLATFORM_ENABLED ?? "false",
      abPlatformBaseUrl: process.env.AB_PLATFORM_BASE_URL ?? "http://localhost:8080",
      betterAuthUrl: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
      betterAuthSecret:
        process.env.BETTER_AUTH_SECRET ?? "",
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
      antiFraudMaxSpinsPerMinute:
        process.env.ANTI_FRAUD_MAX_SPINS_PER_MINUTE ?? "30",
      antiFraudNewAccountCooldownMinutes:
        process.env.ANTI_FRAUD_NEW_ACCOUNT_COOLDOWN_MINUTES ?? "10",
      antiFraudMaxDevicesPerDay:
        process.env.ANTI_FRAUD_MAX_DEVICES_PER_DAY ?? "5",
      antiFraudAllowedCountries:
        process.env.ANTI_FRAUD_ALLOWED_COUNTRIES ?? "RU",
      antiFraudTopupAnomalyMultiplier:
        process.env.ANTI_FRAUD_TOPUP_ANOMALY_MULTIPLIER ?? "3",
      antiFraudManualReviewRiskScore:
        process.env.ANTI_FRAUD_MANUAL_REVIEW_RISK_SCORE ?? "60",
      antiFraudRejectRiskScore:
        process.env.ANTI_FRAUD_REJECT_RISK_SCORE ?? "80",
      antiFraudAutoBlockRiskScore:
        process.env.ANTI_FRAUD_AUTO_BLOCK_RISK_SCORE ?? "90",
      redisUrl: process.env.REDIS_URL ?? "",
      globalRateLimit: process.env.GLOBAL_RATE_LIMIT_PER_MINUTE ?? "100",
      mutationRateLimit: process.env.MUTATION_RATE_LIMIT_PER_MINUTE ?? "20",
      topupLimitsEnabled: process.env.TOPUP_LIMITS_ENABLED ?? "false",
      topupMinMoneyMinor: process.env.TOPUP_MIN_MONEY_MINOR ?? "1000",
      topupMaxMoneyMinor: process.env.TOPUP_MAX_MONEY_MINOR ?? "-1",
      topupDailyLimitMoneyMinor:
        process.env.TOPUP_DAILY_LIMIT_MONEY_MINOR ?? "-1",
      topupMonthlyLimitMoneyMinor:
        process.env.TOPUP_MONTHLY_LIMIT_MONEY_MINOR ?? "-1",
      topupReconciliationEnabled:
        process.env.TOPUP_RECONCILIATION_ENABLED ?? "false",
      topupReconciliationStaleMinutes:
        process.env.TOPUP_RECONCILIATION_STALE_MINUTES ?? "30",
      topupReconciliationBatchSize:
        process.env.TOPUP_RECONCILIATION_BATCH_SIZE ?? "100",
      paymentProvider: process.env.PAYMENT_PROVIDER ?? "mock",
      paymentReturnUrl:
        process.env.PAYMENT_RETURN_URL ?? "http://localhost:3000/profile",
      paymentWebhookSecret: process.env.PAYMENT_WEBHOOK_SECRET ?? "",
      paymentReconcileIntervalMs:
        process.env.PAYMENT_RECONCILE_INTERVAL_MS ?? "60000",
      yookassaShopId: process.env.YOOKASSA_SHOP_ID ?? "",
      yookassaSecret: process.env.YOOKASSA_SECRET ?? "",
      yookassaApiBaseUrl:
        process.env.YOOKASSA_API_BASE_URL ?? "https://api.yookassa.ru",
      groupDrawSchedulerEnabled:
        process.env.GROUP_DRAW_SCHEDULER_ENABLED ?? "true",
      groupDrawSchedulerIntervalMs:
        process.env.GROUP_DRAW_SCHEDULER_INTERVAL_MS ?? "1000",
      groupDrawExtendMs: process.env.GROUP_DRAW_EXTEND_MS ?? "3600000",
      abRegisterOnStartup: process.env.AB_REGISTER_ON_STARTUP ?? "false",
    },
    public: {
      authProvider: process.env.AUTH_PROVIDER ?? "mock",
      abPlatformEnabled: process.env.AB_PLATFORM_ENABLED ?? "false",
      abPlatformBaseUrl: process.env.AB_PLATFORM_BASE_URL ?? "http://localhost:8080",
      sentryDsn: process.env.SENTRY_DSN ?? "",
      walletBerriesRate: process.env.WALLET_BERRIES_RATE ?? "10",
    },
  },
  vite: {
    plugins: tailwindVitePlugins,
  },
  css: ["~/assets/css/main.css"],
  components: [
    {
      path: "~/components",
      extensions: ["vue"],
    },
  ],
  modules: ["@pinia/nuxt", "@vueuse/nuxt", "@nuxtjs/i18n", "shadcn-nuxt", "nuxt-elysia"],
  i18n: {
    strategy: "no_prefix",
    defaultLocale: "ru",
    detectBrowserLanguage: false,
    locales: [
      { code: "ru", name: "Русский", file: "ru.json" },
      { code: "en", name: "English", file: "en.json" },
    ],
    langDir: "../app/locales",
  },
})
