export function useIssueGiftPage() {
  const core = useCore();
  const giftStore = core.stores.giftCodes();

  const maxUses = ref(1);
  const discountBerries = ref(50);
  const ttlHours = ref(0);

  async function onCreateGift() {
    await giftStore.createGift({
      maxUses: maxUses.value,
      discountBerries: discountBerries.value,
      ttlHours: ttlHours.value > 0 ? ttlHours.value : undefined,
    });
  }

  return {
    giftStore,
    maxUses,
    discountBerries,
    ttlHours,
    onCreateGift,
  };
}
