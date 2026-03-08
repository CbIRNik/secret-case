import { toast } from "vue-sonner"

export type AppToast = {
  id: string | number
  title: string
  description?: string
  variant?: "default" | "destructive"
}

export type AppToastPromise<T = unknown> = {
  promise: Promise<T>
  loading: string
  success: string | ((value: T) => string)
  error?: string | ((error: unknown) => string) | false
}

export function useAppToast() {
  function dismissToast(id: string | number) {
    toast.dismiss(id)
  }

  function pushToast<T>(
    toastPayload: Omit<AppToast, "id"> | AppToastPromise<T>,
  ) {
    if ("promise" in toastPayload) {
      return toast.promise(toastPayload.promise, {
        loading: toastPayload.loading,
        success: toastPayload.success,
        error:
          toastPayload.error === false
            ? undefined
            : (toastPayload.error ?? "Something went wrong"),
      })
    }

    const show =
      toastPayload.variant === "destructive" ? toastError : toastDefault
    const id = show(toastPayload.title, {
      description: toastPayload.description,
    })
    return id
  }

  return {
    pushToast,
    dismissToast,
  }
}

const toastDefault = (
  title: string,
  options: { description?: string },
) => toast(title, options)

const toastError = (
  title: string,
  options: { description?: string },
) => toast.error(title, options)
