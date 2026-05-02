export type AppNavRole = "BUYER" | "SELLER" | "MODERATOR" | "ADMIN"

export type AppNavLink = {
  to: string
  labelKey: string
  requiresAuth?: boolean
  roles?: AppNavRole[]
}

export const appNavLinks: AppNavLink[] = [
  { to: "/catalog", labelKey: "nav.catalog" },
  {
    to: "/spin/compose",
    labelKey: "nav.spin",
    requiresAuth: true,
    roles: ["BUYER", "ADMIN"],
  },
  { to: "/profile/history", labelKey: "nav.history", requiresAuth: true },
  {
    to: "/seller/catalog",
    labelKey: "nav.seller",
    requiresAuth: true,
    roles: ["SELLER", "ADMIN"],
  },
  {
    to: "/moderation/catalog",
    labelKey: "nav.moderation",
    requiresAuth: true,
    roles: ["MODERATOR", "ADMIN"],
  },
  {
    to: "/admin/integrations",
    labelKey: "nav.settings",
    requiresAuth: true,
    roles: ["ADMIN"],
  },
]
