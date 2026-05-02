import { computed, watch } from "vue";

function readQueryParam(value: unknown) {
  if (typeof value === "string") {
    return value;
  }

  if (Array.isArray(value)) {
    const firstValue = value.find((item): item is string => typeof item === "string");
    return firstValue;
  }

  return undefined;
}

export function useHomePageWidget() {
  const route = useRoute();
  const router = useRouter();
  const { t } = useI18n();

  function readAuthQueryMode() {
    const queryMode = readQueryParam(route.query.auth);
    if (queryMode) {
      return queryMode;
    }

    const queryString = route.fullPath.includes("?") ? route.fullPath.split("?")[1] : "";
    if (!queryString) {
      return undefined;
    }

    return readQueryParam(new URLSearchParams(queryString).get("auth"));
  }

  const authDialogOpen = ref(false);
  const authQueryMode = computed(() => readAuthQueryMode());
  const authDialogReturnTo = computed(() => readQueryParam(route.query.returnTo));

  async function clearAuthDialogQuery() {
    const query = { ...route.query };
    let changed = false;

    if ("auth" in query) {
      delete query.auth;
      changed = true;
    }

    if ("returnTo" in query) {
      delete query.returnTo;
      changed = true;
    }

    if (!changed) {
      return;
    }

    await router.replace({ query });
  }

  watch(
    authQueryMode,
    (authMode) => {
      authDialogOpen.value = authMode === "register";
    },
    { immediate: true },
  );

  watch(authDialogOpen, (open) => {
    if (!open && authQueryMode.value === "register") {
      void clearAuthDialogQuery();
    }
  });

  return {
    authDialogOpen,
    authDialogReturnTo,
    t,
  };
}
