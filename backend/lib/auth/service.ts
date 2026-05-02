import { createError, deleteCookie, getCookie, type H3Event } from "h3";
import { normalizeBerries } from "~~/backend/lib/berries";
import { clearSessionUserCache, getCurrentUser } from "~~/backend/lib/m1-auth";
import type { Role, User } from "~~/backend/lib/m1-types";
import { getPersistenceRepository } from "~~/backend/lib/persistence";
import type { AuthProvidersResponse } from "~~/core/contracts/api";

const allowedRoles = ["BUYER", "SELLER", "MODERATOR", "ADMIN"] as const;
type AllowedRole = (typeof allowedRoles)[number];

function normalizeRole(input: unknown): AllowedRole {
  if (typeof input !== "string") {
    return "BUYER";
  }
  const role = input.toUpperCase();
  return (allowedRoles as readonly string[]).includes(role)
    ? (role as AllowedRole)
    : "BUYER";
}

function normalizeProvider(input: unknown): string {
  if (typeof input !== "string" || input.length === 0) {
    return "google";
  }

  const normalized = input.toLowerCase().replace(/[^a-z0-9-]/g, "");
  return normalized || "google";
}

function normalizeRoles(input: unknown): Role[] {
  if (!Array.isArray(input) || input.length === 0) {
    return ["BUYER"];
  }

  const roles = input
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.toUpperCase())
    .filter((item): item is Role => allowedRoles.includes(item as AllowedRole));

  return roles.length ? roles : ["BUYER"];
}

function normalizeStartBonus(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return 0;
  }
  return Math.max(0, normalizeBerries(parsed));
}

const adminUsernamePattern = /^[a-z0-9][a-z0-9._-]{2,31}$/i
const minimumAdminPasswordLength = 5

type TemporaryAdminCredentialState = {
  passwordByUsername: Map<string, string>
}

declare global {
  // eslint-disable-next-line no-var
  var __sbTemporaryAdminCredentials: TemporaryAdminCredentialState | undefined
}

const temporaryAdminCredentials =
  globalThis.__sbTemporaryAdminCredentials ?? {
    passwordByUsername: new Map<string, string>(),
  }

globalThis.__sbTemporaryAdminCredentials = temporaryAdminCredentials

function normalizeAdminUsername(input: unknown): string {
  if (typeof input !== "string") {
    return ""
  }
  return input.trim().toLowerCase()
}

function assertAdminCredentialsInput(input: {
  username?: string
  password?: string
}) {
  const username = normalizeAdminUsername(input.username)
  const password = typeof input.password === "string" ? input.password : ""

  if (!adminUsernamePattern.test(username)) {
    throw createError({
      statusCode: 400,
      statusMessage:
        "Invalid username. Use 3-32 chars: latin letters, numbers, dot, underscore, hyphen.",
    })
  }

  if (password.length < minimumAdminPasswordLength || password.length > 128) {
    throw createError({
      statusCode: 400,
      statusMessage: "Password must be 5-128 characters long.",
    })
  }

  return { username, password }
}

function credentialsEmail(username: string): string {
  return `${username}@admin.local`
}

async function ensureTemporaryBootstrapAdmin(
  event: H3Event,
  input: { username: string; password: string },
) {
  if (input.username !== "admin" || input.password !== "admin") {
    return
  }
  const repository = getPersistenceRepository(event)
  const bootstrapEmail = credentialsEmail("admin")
  const existing = await repository.findUserByEmail(bootstrapEmail)
  if (existing) {
    temporaryAdminCredentials.passwordByUsername.set("admin", "admin")
    return
  }

  // TEMPORARY SECURITY NOTE:
  // Bootstrap account is intentionally predictable to unblock admin access in local/demo setups.
  // TODO(production-hardening): remove hardcoded bootstrap credentials, enforce password hashing,
  // and replace self-registration with invite-based admin provisioning.
  await repository.createUser({
    email: bootstrapEmail,
    name: "Temporary Admin Bootstrap",
    roles: ["ADMIN"],
    startBonus: 0,
  })
  temporaryAdminCredentials.passwordByUsername.set("admin", "admin")
}

export async function getAuthSessionSnapshot(event: H3Event) {
  const user = await getCurrentUser(event);

  if (!user) {
    return { authenticated: false as const };
  }

  return {
    authenticated: true as const,
    user,
  };
}

export function listAuthProviders(): AuthProvidersResponse {
  const providerMode = process.env.AUTH_PROVIDER ?? "mock";
  const hasGoogle = (process.env.OAUTH_GOOGLE_CLIENT_ID ?? "").length > 0
    && (process.env.OAUTH_GOOGLE_CLIENT_SECRET ?? "").length > 0;
  const hasGithub = (process.env.OAUTH_GITHUB_CLIENT_ID ?? "").length > 0
    && (process.env.OAUTH_GITHUB_CLIENT_SECRET ?? "").length > 0;
  const hasYandex = (process.env.OAUTH_YANDEX_CLIENT_ID ?? "").length > 0
    && (process.env.OAUTH_YANDEX_CLIENT_SECRET ?? "").length > 0;
  const hasTelegram = (process.env.TELEGRAM_BOT_TOKEN ?? "").length > 0;

  return {
    mode: providerMode,
    providers: [
      { id: "google", enabled: providerMode === "mock" || hasGoogle, required: true },
      { id: "github", enabled: providerMode === "mock" || hasGithub, required: true },
      { id: "yandex", enabled: providerMode === "mock" || hasYandex, required: false },
      { id: "telegram", enabled: providerMode === "mock" || hasTelegram, required: false },
    ],
  };
}

export async function clearLocalAuthSession(event: H3Event) {
  const token = getCookie(event, "sb_session");
  await clearSessionUserCache(event, token);
  deleteCookie(event, "sb_session", { path: "/" });
  return { ok: true as const };
}

export async function createAdminCredentialsSession(
  event: H3Event,
  input: {
    username?: string
    password?: string
  },
) {
  const { username, password } = assertAdminCredentialsInput(input)
  await ensureTemporaryBootstrapAdmin(event, { username, password })

  const repository = getPersistenceRepository(event)
  const user = await repository.findUserByEmail(credentialsEmail(username))
  if (!user || !user.roles.includes("ADMIN")) {
    throw createError({
      statusCode: 401,
      statusMessage: "Invalid admin credentials.",
    })
  }

  const storedPassword = temporaryAdminCredentials.passwordByUsername.get(
    username,
  )
  if (!storedPassword || storedPassword !== password) {
    throw createError({
      statusCode: 401,
      statusMessage: "Invalid admin credentials.",
    })
  }

  const session = await repository.createSession(user.id)

  return {
    user,
    session: {
      token: session.token,
      createdAt: session.createdAt,
    },
  }
}

export async function registerAdminCredentials(
  event: H3Event,
  input: {
    username?: string
    password?: string
    name?: string
  },
) {
  const { username, password } = assertAdminCredentialsInput(input)
  const repository = getPersistenceRepository(event)
  const email = credentialsEmail(username)
  const existing = await repository.findUserByEmail(email)

  if (existing) {
    throw createError({
      statusCode: 409,
      statusMessage: "Admin account already exists.",
    })
  }

  // TEMPORARY SECURITY NOTE:
  // Registration currently provisions ADMIN role directly for rapid bootstrap.
  // TODO(production-hardening): require existing admin approval and hashed password storage.
  const user = await repository.createUser({
    email,
    name: input.name?.trim() || `${username} admin`,
    roles: ["ADMIN"],
    startBonus: 0,
  })
  // TEMPORARY SECURITY NOTE:
  // Passwords are held in process memory only for short-lived bootstrap use.
  // TODO(production-hardening): use durable hashed password storage with rotation policy.
  temporaryAdminCredentials.passwordByUsername.set(username, password)
  const session = await repository.createSession(user.id)

  return {
    user,
    session: {
      token: session.token,
      createdAt: session.createdAt,
    },
  }
}

export async function createMockAuthSession(
  event: H3Event,
  input: {
    provider?: string;
    role?: string;
    email?: string;
    name?: string;
    roles?: string[];
    fresh?: boolean;
  },
) {
  const repository = getPersistenceRepository(event);
  const config = useRuntimeConfig(event);
  const provider = normalizeProvider(input.provider);
  const role = normalizeRole(input.role);
  const fresh = input.fresh ?? true;
  const email = input.email ?? (fresh
    ? `${provider}-${Date.now()}-${Math.floor(Math.random() * 10_000)}@example.local`
    : `${provider}-buyer@example.local`);
  const name = input.name ?? (role === "SELLER" ? "Seller" : "Buyer");
  const roles = input.roles ? normalizeRoles(input.roles) : [role];
  const startBonus = normalizeStartBonus(config.mvp.walletStartBonusBerries);

  let user: User | null = fresh ? null : await repository.findUserByEmail(email);
  if (!user) {
    user = await repository.createUser({
      email,
      name,
      roles,
      startBonus,
    });
  }

  const session = await repository.createSession(user.id);

  return {
    user,
    session: {
      token: session.token,
      createdAt: session.createdAt,
    },
  };
}
