export default defineNuxtRouteMiddleware(async () => {
  const core = useCore()
  const sessionStore = core.stores.session()

  const authenticated = await sessionStore.ensureSessionLoaded(true)
  if (!authenticated) {
    return navigateTo("/")
  }

  const hasAdminRole = sessionStore.user?.roles?.includes("ADMIN")
  if (!hasAdminRole) {
    return navigateTo("/")
  }
})
