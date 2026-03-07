import { requireSellerRole } from "~~/server/lib/m1-auth"
import { syncWbCatalog, listWbSyncLog } from "~~/server/lib/wb-sync-worker"

export default defineEventHandler(async (event) => {
  await requireSellerRole(event)
  const summary = await syncWbCatalog()
  return {
    summary,
    logs: listWbSyncLog(20),
  }
})
