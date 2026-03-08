export default defineNuxtRouteMiddleware(async (to) => {
  const core = useCore()
  const sessionStore = core.stores.session()

  const authenticated = await sessionStore.ensureSessionLoaded(true)
  if (!authenticated) {
    return navigateTo({
      path: '/',
      query: {
        auth: 'register',
        returnTo: to.fullPath,
      },
    })
  }

  const hasAdminRole = sessionStore.user?.roles?.includes("ADMIN")
  if (!hasAdminRole) {
    return navigateTo("/")
  }
})
