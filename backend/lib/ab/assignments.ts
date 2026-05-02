import { getCookie, setCookie, type H3Event } from "h3";

const AB_ASSIGNMENTS_COOKIE = "sb_ab_assignments";
const ASSIGNMENTS_CONTEXT_KEY = "__ab_assignments_cookie_cache__";
const MAX_ASSIGNMENTS = 24;
const MAX_ASSIGNMENT_AGE_MS = 14 * 24 * 60 * 60 * 1000;
const COOKIE_MAX_AGE_SECONDS = 14 * 24 * 60 * 60;

export interface StoredAbAssignment {
  flagKey: string;
  userId: string | null;
  token: string;
  decisionId: string;
  experimentKey: string;
  variantKey: string;
  updatedAt: string;
  exposedAt?: string | null;
}

function assignmentIdentity(input: Pick<StoredAbAssignment, "flagKey" | "userId">) {
  return `${input.userId ?? "anonymous"}:${input.flagKey}`;
}

function decodeAssignments(raw: string | undefined): StoredAbAssignment[] {
  if (!raw) {
    return [];
  }

  try {
    const decoded = Buffer.from(raw, "base64url").toString("utf-8");
    const parsed = JSON.parse(decoded) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }

    return normalizeAssignments(parsed);
  } catch {
    return [];
  }
}

function encodeAssignments(assignments: StoredAbAssignment[]) {
  return Buffer.from(JSON.stringify(assignments), "utf-8").toString("base64url");
}

function normalizeAssignments(input: unknown[]): StoredAbAssignment[] {
  const now = Date.now();
  const deduped = new Map<string, StoredAbAssignment>();

  for (const item of input) {
    if (!item || typeof item !== "object") {
      continue;
    }

    const candidate = item as Partial<StoredAbAssignment>;
    if (
      typeof candidate.flagKey !== "string"
      || (candidate.userId !== null && typeof candidate.userId !== "string" && typeof candidate.userId !== "undefined")
      || typeof candidate.token !== "string"
      || typeof candidate.decisionId !== "string"
      || typeof candidate.experimentKey !== "string"
      || typeof candidate.variantKey !== "string"
      || typeof candidate.updatedAt !== "string"
    ) {
      continue;
    }

    const updatedAtMs = Date.parse(candidate.updatedAt);
    if (!Number.isFinite(updatedAtMs) || now - updatedAtMs > MAX_ASSIGNMENT_AGE_MS) {
      continue;
    }

    const normalized: StoredAbAssignment = {
      flagKey: candidate.flagKey,
      userId: candidate.userId ?? null,
      token: candidate.token,
      decisionId: candidate.decisionId,
      experimentKey: candidate.experimentKey,
      variantKey: candidate.variantKey,
      updatedAt: candidate.updatedAt,
      exposedAt: typeof candidate.exposedAt === "string" ? candidate.exposedAt : null,
    };

    deduped.set(assignmentIdentity(normalized), normalized);
  }

  return Array.from(deduped.values())
    .sort((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt))
    .slice(0, MAX_ASSIGNMENTS);
}

function getRequestAssignments(event: H3Event) {
  const context = event.context as Record<string, unknown>;
  if (!Array.isArray(context[ASSIGNMENTS_CONTEXT_KEY])) {
    context[ASSIGNMENTS_CONTEXT_KEY] = decodeAssignments(
      getCookie(event, AB_ASSIGNMENTS_COOKIE),
    );
  }

  return context[ASSIGNMENTS_CONTEXT_KEY] as StoredAbAssignment[];
}

function commitAssignments(event: H3Event, assignments: StoredAbAssignment[]) {
  const normalized = normalizeAssignments(assignments);
  const context = event.context as Record<string, unknown>;
  context[ASSIGNMENTS_CONTEXT_KEY] = normalized;
  setCookie(event, AB_ASSIGNMENTS_COOKIE, encodeAssignments(normalized), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === "production",
  });
}

export function storeAbAssignment(
  event: H3Event,
  assignment: Omit<StoredAbAssignment, "updatedAt" | "exposedAt">,
) {
  const current = getRequestAssignments(event);
  const identity = assignmentIdentity(assignment);
  const previous = current.find((item) => assignmentIdentity(item) === identity) ?? null;
  const next: StoredAbAssignment = {
    ...assignment,
    updatedAt: new Date().toISOString(),
    exposedAt: previous?.token === assignment.token ? previous.exposedAt ?? null : null,
  };

  commitAssignments(event, [
    next,
    ...current.filter((item) => assignmentIdentity(item) !== identity),
  ]);

  return next;
}

export function getStoredAbAssignment(
  event: H3Event,
  input: { flagKey: string; userId: string | null },
) {
  return (
    getRequestAssignments(event).find((item) =>
      item.flagKey === input.flagKey
      && item.userId === input.userId,
    ) ?? null
  );
}

export function markAbAssignmentExposed(
  event: H3Event,
  input: { flagKey: string; userId: string | null; exposedAt?: string },
) {
  const current = getRequestAssignments(event);
  const identity = assignmentIdentity(input);
  const target = current.find((item) => assignmentIdentity(item) === identity);

  if (!target || target.exposedAt) {
    return target ?? null;
  }

  const next: StoredAbAssignment = {
    ...target,
    exposedAt: input.exposedAt ?? new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  commitAssignments(event, [
    next,
    ...current.filter((item) => assignmentIdentity(item) !== identity),
  ]);

  return next;
}
