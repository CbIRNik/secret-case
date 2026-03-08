import { requireAnyRole } from '~~/server/lib/m1-auth'
import { getPersistenceRepository } from '~~/server/lib/persistence'

export default defineEventHandler(async (event) => {
  const repository = getPersistenceRepository(event)
  const user = await requireAnyRole(event, ['BUYER', 'SELLER', 'MODERATOR', 'ADMIN'])

  const updatedCount = await repository.markAllNotificationsAsRead(user.id)

  return {
    updatedCount,
  }
})
