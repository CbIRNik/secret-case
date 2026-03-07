import { listCatalogProducts } from '~~/server/lib/m1-catalog'
import { getOrSetCacheValue } from '~~/server/lib/cache'

export default defineEventHandler(async (event) => {
  const url = new URL(event.node.req.url || '', `http://localhost`)
  const q = url.searchParams.get('q') || ''
  return getOrSetCacheValue(event, `catalog:search:${q.toLowerCase()}`, 60, async () => {
    const items = listCatalogProducts().filter((p) => p.title.toLowerCase().includes(q.toLowerCase()))
    return { items }
  })
})
