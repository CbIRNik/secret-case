export function useRedeemGiftPage() {
  const core = useCore();
  const giftStore = core.stores.giftCodes();

  const code = ref("");

  async function onRedeem() {
    if (!code.value) {
      return;
    }

    await giftStore.redeemGift(code.value);
  }

  return {
    giftStore,
    code,
    onRedeem,
  };
}
