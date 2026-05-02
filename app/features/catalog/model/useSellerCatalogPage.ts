interface ProductRow {
  id: string;
  title: string;
  priceMinor: number;
  imageUrls?: string[];
  source?: "LOCAL" | "WB";
}

export function useSellerCatalogPage() {
  const core = useCore();
  const sellerCatalogStore = core.stores.sellerCatalog();
  const { formatDualPriceMinor } = usePriceDisplay();

  const isHydrated = ref(false);
  const title = ref("");
  const priceMinor = ref(10000);
  const createImages = ref<string[]>([]);
  const editingId = ref<string | null>(null);
  const editTitle = ref("");
  const editPrice = ref(0);
  const editImages = ref<string[]>([]);
  const uploadingImages = ref(false);
  const dragIndexCreate = ref<number | null>(null);
  const dragIndexEdit = ref<number | null>(null);

  const sellerItems = computed(() => sellerCatalogStore.items as ProductRow[]);
  const isBusy = computed(() => sellerCatalogStore.busy || uploadingImages.value);

  function reorderUrls(target: "create" | "edit", from: number, to: number) {
    const imageList = target === "create" ? createImages : editImages;
    if (from === to || from < 0 || to < 0 || from >= imageList.value.length || to >= imageList.value.length) {
      return;
    }

    const next = imageList.value.slice();
    const [moved] = next.splice(from, 1);
    if (!moved) {
      return;
    }

    next.splice(to, 0, moved);
    imageList.value = next;
  }

  function removeImage(target: "create" | "edit", index: number) {
    const imageList = target === "create" ? createImages : editImages;
    imageList.value = imageList.value.filter((_, currentIndex) => currentIndex !== index);
  }

  async function uploadFiles(files: File[], target: "create" | "edit") {
    if (!files.length) {
      return;
    }

    const imageList = target === "create" ? createImages : editImages;
    uploadingImages.value = true;

    try {
      const uploaded = await Promise.all(files.map((file) => core.api.files.uploadImage(file)));
      imageList.value = [...imageList.value, ...uploaded.map((entry) => entry.file.url)];
    } catch (error) {
      sellerCatalogStore.errorText = (error as Error).message;
    } finally {
      uploadingImages.value = false;
    }
  }

  async function onInputFiles(event: Event, target: "create" | "edit") {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) {
      return;
    }

    await uploadFiles(Array.from(input.files), target);
    input.value = "";
  }

  async function onDropFiles(event: DragEvent, target: "create" | "edit") {
    event.preventDefault();
    const files = Array.from(event.dataTransfer?.files ?? []);
    const onlyImages = files.filter((file) => file.type.startsWith("image/"));
    await uploadFiles(onlyImages, target);
  }

  async function createProduct() {
    await sellerCatalogStore.createProduct({
      title: title.value,
      priceMinor: priceMinor.value,
      imageUrls: createImages.value,
    });

    if (!sellerCatalogStore.errorText) {
      title.value = "";
      priceMinor.value = 10000;
      createImages.value = [];
    }
  }

  function startEdit(item: ProductRow) {
    editingId.value = item.id;
    editTitle.value = item.title;
    editPrice.value = item.priceMinor;
    editImages.value = (item.imageUrls ?? []).slice();
  }

  function cancelEdit() {
    editingId.value = null;
  }

  async function saveEdit() {
    if (!editingId.value) {
      return;
    }

    await sellerCatalogStore.updateProduct(editingId.value, {
      title: editTitle.value,
      priceMinor: editPrice.value,
      imageUrls: editImages.value,
    });

    if (!sellerCatalogStore.errorText) {
      editingId.value = null;
    }
  }

  onMounted(() => {
    isHydrated.value = true;
    void sellerCatalogStore.refreshMine();
  });

  return {
    isHydrated,
    title,
    priceMinor,
    createImages,
    editingId,
    editTitle,
    editPrice,
    editImages,
    uploadingImages,
    dragIndexCreate,
    dragIndexEdit,
    sellerItems,
    sellerCatalogStore,
    isBusy,
    formatDualPriceMinor,
    reorderUrls,
    removeImage,
    onInputFiles,
    onDropFiles,
    createProduct,
    startEdit,
    cancelEdit,
    saveEdit,
  };
}
