import { NOTIFICATIONS_DROPDOWN_PAGE_SIZE } from "~~/shared/config/notifications"
import { useNotificationsStore } from "./notifications"

export async function refreshNotificationsAfterAction() {
  await useNotificationsStore().refresh({
    unreadOnly: true,
    page: 1,
    pageSize: NOTIFICATIONS_DROPDOWN_PAGE_SIZE,
    updateItems: false,
    throwOnError: true,
  })
}
