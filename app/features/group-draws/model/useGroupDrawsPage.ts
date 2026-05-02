export async function useGroupDrawsPage() {
  const core = useCore();
  const sessionStore = core.stores.session();
  const groupDrawStore = core.stores.groupDraws();

  const canCreate = computed(() => sessionStore.user?.roles.includes("ADMIN") ?? false);

  await callOnce("group-draws-list", async () => {
    await groupDrawStore.refreshList();
  });

  async function createDraw(payload: {
    title: string;
    minParticipants: number;
    maxParticipants: number | null;
    scheduledAt: string | null;
    underfillAction: "EXTEND" | "CANCEL";
    items: Array<{ productId: string }>;
  }) {
    await groupDrawStore.create(payload);
  }

  return {
    canCreate,
    groupDrawStore,
    createDraw,
  };
}
