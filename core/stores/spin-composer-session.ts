export const SPIN_COMPOSER_MAX_ITEMS = 20
export const SPIN_COMPOSER_SESSION_KEY = "spin-composer-state:v1"

export type SpinSelectedItem = {
  id: string
  productId: string
}

export type SpinComposerSessionState = {
  selectedItems: SpinSelectedItem[]
  excludedIds: string[]
  code: string
}

export function normalizeSpinSelection(ids: unknown): string[] {
  if (!Array.isArray(ids)) {
    return []
  }

  return ids
    .filter((id): id is string => typeof id === "string" && id.trim().length > 0)
    .slice(0, SPIN_COMPOSER_MAX_ITEMS)
}

export function normalizeSpinSelectionIds(ids: unknown): string[] {
  if (!Array.isArray(ids)) {
    return []
  }

  return [...new Set(ids.filter((id): id is string => typeof id === "string" && id.trim().length > 0))]
}

export function createSpinSelectionItem(productId: string): SpinSelectedItem {
  return {
    id: `${productId}:${Date.now()}:${Math.random().toString(36).slice(2, 9)}`,
    productId,
  }
}

export function normalizeSpinSelectedItems(
  selectedItems: unknown,
  legacySelectedIds: unknown,
): SpinSelectedItem[] {
  if (Array.isArray(selectedItems)) {
    return selectedItems
      .map((item) => {
        if (!item || typeof item !== "object") {
          return null
        }
        const candidate = item as Partial<SpinSelectedItem>
        if (
          typeof candidate.id !== "string" || candidate.id.trim().length === 0
          || typeof candidate.productId !== "string" || candidate.productId.trim().length === 0
        ) {
          return null
        }
        return {
          id: candidate.id,
          productId: candidate.productId,
        }
      })
      .filter((item): item is SpinSelectedItem => Boolean(item))
      .slice(0, SPIN_COMPOSER_MAX_ITEMS)
  }

  return normalizeSpinSelection(legacySelectedIds).map((productId) => createSpinSelectionItem(productId))
}

function readSpinComposerStorageValue() {
  if (!import.meta.client) {
    return null
  }

  return (
    window.localStorage.getItem(SPIN_COMPOSER_SESSION_KEY)
    ?? window.sessionStorage.getItem(SPIN_COMPOSER_SESSION_KEY)
  )
}

export function parseSpinComposerSessionState(rawValue: string | null): SpinComposerSessionState | null {
  if (!rawValue) {
    return null
  }

  try {
    const parsed = JSON.parse(rawValue) as Partial<SpinComposerSessionState> & { selectedIds?: unknown }
    const hasStructuredSelections = Array.isArray(parsed.selectedItems)
    const selected = normalizeSpinSelectedItems(parsed.selectedItems, parsed.selectedIds)
    const excludedRawIds = normalizeSpinSelectionIds(parsed.excludedIds)
    const excludedIds = hasStructuredSelections
      ? excludedRawIds.filter((id) => selected.some((item) => item.id === id))
      : selected
          .filter((item) => excludedRawIds.includes(item.productId))
          .map((item) => item.id)

    return {
      selectedItems: selected,
      excludedIds,
      code: typeof parsed.code === "string" ? parsed.code : "",
    }
  } catch {
    return null
  }
}

export function readSpinComposerSessionState(): SpinComposerSessionState | null {
  if (!import.meta.client) {
    return null
  }

  return parseSpinComposerSessionState(readSpinComposerStorageValue())
}
