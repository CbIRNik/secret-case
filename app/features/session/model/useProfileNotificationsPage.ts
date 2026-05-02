import type { NotificationDto } from "~~/core/contracts/api";

export function useProfileNotificationsPage() {
  const core = useCore();
  const notificationsStore = core.stores.notifications();
  const { t, te } = useI18n();
  const { pushToast } = useAppToast();

  const filter = ref<"all" | "unread">("all");
  const readingIds = ref<string[]>([]);
  const currentPage = ref(1);
  const pageSize = 5;
  const hasLoaded = ref(false);

  const pagedItems = computed(() => notificationsStore.items);
  const totalItems = computed(() => notificationsStore.total);
  const totalPages = computed(() => Math.max(1, Math.ceil(totalItems.value / pageSize)));
  const hasUnread = computed(() => notificationsStore.unreadCount > 0);

  function isReading(id: string) {
    return readingIds.value.includes(id);
  }

  async function refresh(page = currentPage.value) {
    const safePage = Math.max(1, page);

    await notificationsStore.refresh({
      unreadOnly: filter.value === "unread",
      page: safePage,
      pageSize,
    });

    hasLoaded.value = true;

    const boundedPage = Math.min(safePage, totalPages.value);
    if (boundedPage !== safePage) {
      currentPage.value = boundedPage;
      return;
    }

    currentPage.value = safePage;
  }

  async function handleMarkRead(id: string) {
    if (isReading(id)) {
      return;
    }

    const item = notificationsStore.items.find((entry: NotificationDto) => entry.id === id);
    if (!item || item.read) {
      return;
    }

    readingIds.value = [...readingIds.value, id];
    try {
      await notificationsStore.markRead(id);
      await refresh();
    } catch (error) {
      const errorKey = notificationsStore.errorText ?? (error as Error).message;
      pushToast({
        title: t("toast.requestFailed"),
        description: te(errorKey) ? t(errorKey) : t("notifications.errors.generic"),
        variant: "destructive",
      });
    } finally {
      readingIds.value = readingIds.value.filter((entry) => entry !== id);
    }
  }

  async function handleMarkAllRead() {
    if (!hasUnread.value || notificationsStore.markAllLoading) {
      return;
    }

    try {
      await notificationsStore.markAllRead();
      await refresh();
    } catch {
      const errorKey = notificationsStore.errorText ?? "notifications.errors.generic";
      pushToast({
        title: t("toast.requestFailed"),
        description: te(errorKey) ? t(errorKey) : t("notifications.errors.generic"),
        variant: "destructive",
      });
    }
  }

  watch(filter, () => {
    currentPage.value = 1;
    void refresh(1);
  });

  watch(currentPage, (value, previous) => {
    if (value === previous) {
      return;
    }

    void refresh(value);
  });

  onMounted(() => {
    void callOnce("profile-notifications-bootstrap", async () => {
      await refresh(1);
    });
  });

  return {
    notificationsStore,
    filter,
    currentPage,
    pageSize,
    hasLoaded,
    pagedItems,
    totalItems,
    totalPages,
    hasUnread,
    isReading,
    handleMarkRead,
    handleMarkAllRead,
  };
}
