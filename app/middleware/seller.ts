export default defineNuxtRouteMiddleware(async () => {
  const core = useCore()
  const sessionStore = core.stores.session()

  const authenticated = await sessionStore.ensureSessionLoaded(true)
  if (!authenticated) {
    return navigateTo("/")
  }

  const roles = sessionStore.user?.roles ?? []
  if (!roles.includes("SELLER") && !roles.includes("ADMIN")) {
    return navigateTo("/")
  }
})
