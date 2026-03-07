export type AppNavRole = "BUYER" | "SELLER" | "MODERATOR" | "ADMIN"

export type AppNavLink = {
  to: string
  label: string
  requiresAuth?: boolean
  roles?: AppNavRole[]
}

export const appNavLinks: AppNavLink[] = [
  { to: "/", label: "Catalog" },
  {
    to: "/spin/compose",
    label: "Spin",
    requiresAuth: true,
    roles: ["BUYER", "ADMIN"],
  },
  { to: "/profile/history", label: "History", requiresAuth: true },
  {
    to: "/seller/catalog",
    label: "Seller",
    requiresAuth: true,
    roles: ["SELLER", "ADMIN"],
  },
  {
    to: "/moderation/catalog",
    label: "Moderation",
    requiresAuth: true,
    roles: ["MODERATOR", "ADMIN"],
  },
  {
    to: "/admin/settings",
    label: "Settings",
    requiresAuth: true,
    roles: ["ADMIN"],
  },
]
