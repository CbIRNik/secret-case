export async function useGroupDrawDetailPage() {
  const route = useRoute();
  const core = useCore();
  const groupDrawStore = core.stores.groupDraws();
  const sessionStore = core.stores.session();

  const drawId = computed(() => String(route.params.id ?? ""));
  const isAdmin = computed(() => sessionStore.user?.roles.includes("ADMIN") ?? false);
  const currentDraw = computed(() => groupDrawStore.current);
  const canJoin = computed(() => {
    const status = currentDraw.value?.status;
    return status === "OPEN" || status === "EXTENDED";
  });

  await callOnce(`group-draw-${drawId.value}`, async () => {
    await groupDrawStore.loadById(drawId.value);
  });

  async function join() {
    await groupDrawStore.join(drawId.value);
  }

  async function finalizeNow() {
    await groupDrawStore.finalize(drawId.value);
  }

  return {
    currentDraw,
    drawId,
    groupDrawStore,
    isAdmin,
    canJoin,
    join,
    finalizeNow,
  };
}
