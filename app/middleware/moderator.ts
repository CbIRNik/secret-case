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

  const roles = sessionStore.user?.roles ?? []
  if (!roles.includes("MODERATOR") && !roles.includes("ADMIN")) {
    return navigateTo("/")
  }
})
