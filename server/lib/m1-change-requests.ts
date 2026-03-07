import { randomUUID } from 'node:crypto'
import type { CatalogProduct } from './m1-catalog'
import { findCatalogProductById, updateCatalogProduct } from './m1-catalog'

export type ChangeStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

export interface ChangeRequest {
  id: string
  productId: string
  sellerId: string
  requestedVersion: number
  patch: Record<string, unknown>
  status: ChangeStatus
  reviewAfter?: string | null
  reviewedAt?: string | null
  reviewerId?: string | null
  rejectReason?: string | null
  createdAt: string
}

declare global {
  // keep collection across hot reloads
  // eslint-disable-next-line no-var
  var __sbChangeRequests: ChangeRequest[] | undefined
}

const store = globalThis.__sbChangeRequests ?? []
globalThis.__sbChangeRequests = store

export function listPendingChangeRequests() {
  return store.filter((r) => r.status === 'PENDING')
}

function normalizePatch(patch: Record<string, unknown>) {
  const next: { title?: string; priceMinor?: number } = {}
  if (patch.title !== undefined) {
    const title = String(patch.title).trim()
    if (!title || title.length < 2) {
      throw new Error('title must contain at least 2 characters')
    }
    next.title = title
  }

  if (patch.priceMinor !== undefined) {
    const priceMinor = Number(patch.priceMinor)
    if (!Number.isFinite(priceMinor) || priceMinor <= 0) {
      throw new Error('priceMinor must be greater than 0')
    }
    next.priceMinor = Math.round(priceMinor)
  }

  if (next.title === undefined && next.priceMinor === undefined) {
    throw new Error('At least one field must be provided')
  }

  return next
}

export function createChangeRequest(sellerId: string, productId: string, patch: Record<string, unknown>) {
  const product = findCatalogProductById(productId)
  if (!product) {
    throw new Error('Product not found')
  }

  const normalizedPatch = normalizePatch(patch)
  const id = `cr_${randomUUID()}`
  const requestedVersion = product.version + 1
  const now = new Date().toISOString()
  const item: ChangeRequest = {
    id,
    productId,
    sellerId,
    requestedVersion,
    patch: normalizedPatch,
    status: 'PENDING',
    reviewAfter: null,
    reviewedAt: null,
    reviewerId: null,
    rejectReason: null,
    createdAt: now,
  }

  store.push(item)
  return item
}

export function findChangeRequestById(id: string) {
  return store.find((r) => r.id === id) ?? null
}

export function approveChangeRequest(id: string, reviewerId: string) {
  const req = findChangeRequestById(id)
  if (!req) {
    throw new Error('ChangeRequest not found')
  }
  if (req.status !== 'PENDING') {
    throw new Error('ChangeRequest is not pending')
  }

  const product = findCatalogProductById(req.productId)
  if (!product) {
    throw new Error('Product not found')
  }

  // Ensure version hasn't diverged
  if (product.version !== req.requestedVersion - 1) {
    throw new Error('Version conflict')
  }

  const patch = normalizePatch(req.patch)

  // Apply patch using existing catalog helper
  const updated = updateCatalogProduct({ id: req.productId, ...patch })
  if (!updated) {
    throw new Error('Failed to apply patch')
  }

  req.status = 'APPROVED'
  req.reviewerId = reviewerId
  req.reviewedAt = new Date().toISOString()
  req.rejectReason = null

  return { request: req, product: updated }
}

export function rejectChangeRequest(id: string, reviewerId: string, reason?: string) {
  const req = findChangeRequestById(id)
  if (!req) {
    throw new Error('ChangeRequest not found')
  }
  if (req.status !== 'PENDING') {
    throw new Error('ChangeRequest is not pending')
  }

  req.status = 'REJECTED'
  req.reviewerId = reviewerId
  req.reviewedAt = new Date().toISOString()
  req.rejectReason = reason?.trim() ? reason.trim() : null

  return req
}
