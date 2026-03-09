export type AuthProviderId = "google" | "github" | "yandex" | "telegram";

export type AuthProvidersResponse = {
  mode: "mock" | "better-auth" | string;
  providers: Array<{ id: AuthProviderId; enabled: boolean }>;
};

const AUTH_PROVIDER_IDS: AuthProviderId[] = [
  "google",
  "github",
  "yandex",
  "telegram",
];

export function createAuthProvidersFallback(
  mode: string | undefined,
): AuthProvidersResponse {
  const resolvedMode = mode ?? "mock";
  const providersEnabled = resolvedMode === "mock";

  return {
    mode: resolvedMode,
    providers: AUTH_PROVIDER_IDS.map((id) => ({
      id,
      enabled: providersEnabled,
    })),
  };
}
