import { randomUUID } from "node:crypto"
import { getWbProductById } from "./wb-client"
import {
  listCatalogProductsBySource,
  updateCatalogProduct,
} from "./m1-catalog"
import type { CatalogProduct } from "./m1-catalog"
import { mapWbToCatalog } from "./wb-mapper"

export interface ProductSyncLog {
  id: string
  productId: string
  sourceRef: string
  status: "UPDATED" | "NO_CHANGES" | "MISSING_SOURCE_REF" | "NOT_FOUND"
  changes: string[]
  syncedAt: string
}

declare global {
  // eslint-disable-next-line no-var
  var __sbWbSyncLogs: ProductSyncLog[] | undefined
}

const syncLogs = globalThis.__sbWbSyncLogs ?? []
globalThis.__sbWbSyncLogs = syncLogs

function pushSyncLog(entry: ProductSyncLog): void {
  syncLogs.unshift(entry)
  if (syncLogs.length > 500) {
    syncLogs.length = 500
  }
}

function collectChanges(existing: CatalogProduct, mapped: CatalogProduct): string[] {
  const changes: string[] = []
  if (existing.title !== mapped.title) {
    changes.push("title")
  }
  if (existing.priceMinor !== mapped.priceMinor) {
    changes.push("priceMinor")
  }
  if (existing.status !== mapped.status) {
    changes.push("status")
  }
  if ((existing.category ?? "") !== (mapped.category ?? "")) {
    changes.push("category")
  }
  const existingImage = existing.imageUrls[0] ?? ""
  const mappedImage = mapped.imageUrls[0] ?? ""
  if (existingImage !== mappedImage) {
    changes.push("imageUrls")
  }
  return changes
}

export async function syncWbCatalog(): Promise<{ updated: number; skipped: number }> {
  const wbProducts = listCatalogProductsBySource("WB")
  let updated = 0
  let skipped = 0

  for (const product of wbProducts) {
    if (!product.sourceRef) {
      skipped += 1
      pushSyncLog({
        id: randomUUID(),
        productId: product.id,
        sourceRef: "",
        status: "MISSING_SOURCE_REF",
        changes: [],
        syncedAt: new Date().toISOString(),
      })
      continue
    }

    const wb = await getWbProductById(product.sourceRef)
    if (!wb) {
      skipped += 1
      pushSyncLog({
        id: randomUUID(),
        productId: product.id,
        sourceRef: product.sourceRef,
        status: "NOT_FOUND",
        changes: [],
        syncedAt: new Date().toISOString(),
      })
      continue
    }

    const mapped = mapWbToCatalog({
      wb,
      sellerId: product.sellerId,
      id: product.id,
    })
    const changes = collectChanges(product, mapped)
    if (changes.length === 0) {
      skipped += 1
      pushSyncLog({
        id: randomUUID(),
        productId: product.id,
        sourceRef: product.sourceRef,
        status: "NO_CHANGES",
        changes,
        syncedAt: new Date().toISOString(),
      })
      continue
    }

    updateCatalogProduct({
      id: product.id,
      title: mapped.title,
      priceMinor: mapped.priceMinor,
      status: mapped.status,
      category: mapped.category,
      imageUrls: mapped.imageUrls,
    })
    updated += 1
    pushSyncLog({
      id: randomUUID(),
      productId: product.id,
      sourceRef: product.sourceRef,
      status: "UPDATED",
      changes,
      syncedAt: new Date().toISOString(),
    })
  }

  return { updated, skipped }
}

export function listWbSyncLog(limit = 50): ProductSyncLog[] {
  return syncLogs.slice(0, Math.max(1, limit))
}
