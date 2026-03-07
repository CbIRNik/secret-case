export type AppToast = {
  id: string
  title: string
  description?: string
  variant?: "default" | "destructive"
}

const TOAST_TIMEOUT_MS = 5000

export function useAppToast() {
  const toasts = useState<AppToast[]>("app-toasts", () => [])

  function dismissToast(id: string) {
    toasts.value = toasts.value.filter((toast) => toast.id !== id)
  }

  function pushToast(toast: Omit<AppToast, "id">) {
    const id = `${Date.now()}_${Math.floor(Math.random() * 10000)}`
    toasts.value = [...toasts.value, { id, ...toast }]
    setTimeout(() => dismissToast(id), TOAST_TIMEOUT_MS)
  }

  return {
    toasts,
    pushToast,
    dismissToast,
  }
}
