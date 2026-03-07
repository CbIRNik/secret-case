import { listCatalogProducts } from '~~/server/lib/m1-catalog'

export default defineEventHandler((event) => {
  const url = new URL(event.node.req.url || '', `http://localhost`)
  const q = url.searchParams.get('q') || ''
  const items = listCatalogProducts().filter((p) => p.title.toLowerCase().includes(q.toLowerCase()))
  return { items }
})
