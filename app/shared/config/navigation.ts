export type AppNavRole = "BUYER" | "SELLER" | "MODERATOR" | "ADMIN"

export type AppNavLink = {
  to: string
  label: string
  requiresAuth?: boolean
  roles?: AppNavRole[]
}

export const appNavLinks: AppNavLink[] = [
  { to: "/", label: "Обзор" },
  {
    to: "/spin/compose",
    label: "Крутка",
    requiresAuth: true,
    roles: ["BUYER", "ADMIN"],
  },
  { to: "/profile/history", label: "История", requiresAuth: true },
  {
    to: "/seller/catalog",
    label: "Seller",
    requiresAuth: true,
    roles: ["SELLER", "ADMIN"],
  },
  {
    to: "/moderation/catalog",
    label: "Mod",
    requiresAuth: true,
    roles: ["MODERATOR", "ADMIN"],
  },
]
