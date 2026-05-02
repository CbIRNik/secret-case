import { createError, type H3Event } from "h3";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { extname, join, normalize } from "node:path";
import { getAbFlagsAdapter } from "~~/backend/lib/ab";
import { trackAbExposure } from "~~/backend/lib/ab/tracking";
import { getCurrentUser } from "~~/backend/lib/m1-auth";
import { processImageVariants } from "~~/backend/lib/storage/image-processor";
import { getStorageAdapter, getStorageBaseDir } from "~~/backend/lib/storage";
import type { AbFlagsResponse, UploadedImageDto } from "~~/core/contracts/api";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};
const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

function safeFilename(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9._-]/g, "_");
}

function buildObjectKey(baseName: string, suffix: "original" | "thumb" | "medium", ext: string) {
  const suffixPart = suffix === "original" ? "" : `-${suffix}`;
  return `uploads/${Date.now()}-${randomUUID()}-${baseName}${suffixPart}${ext}`;
}

function normalizeMime(inputType: string | undefined, filename: string) {
  const fromType = inputType?.toLowerCase() ?? "";
  if (ALLOWED_MIME.has(fromType)) {
    return fromType;
  }

  const fromExt = MIME_BY_EXT[extname(filename).toLowerCase()];
  if (fromExt) {
    return fromExt;
  }

  throw createError({ statusCode: 422, statusMessage: "Only image uploads are allowed" });
}

function getContentType(key: string) {
  if (key.endsWith(".png")) return "image/png";
  if (key.endsWith(".jpg") || key.endsWith(".jpeg")) return "image/jpeg";
  if (key.endsWith(".webp")) return "image/webp";
  if (key.endsWith(".gif")) return "image/gif";
  if (key.endsWith(".svg")) return "image/svg+xml";
  if (key.endsWith(".txt")) return "text/plain; charset=utf-8";
  if (key.endsWith(".json")) return "application/json; charset=utf-8";
  return "application/octet-stream";
}

export function parseAbFlagKeys(value: string | string[]) {
  const rawValues = Array.isArray(value) ? value : [value];
  return rawValues
    .flatMap((item) => item.split(","))
    .map((key) => key.trim())
    .filter((key) => key.length > 0);
}

export async function uploadSellerImageFile(
  event: H3Event,
  file: File,
): Promise<{ file: UploadedImageDto }> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw createError({ statusCode: 422, statusMessage: "File is too large" });
  }

  const normalizedName = safeFilename(file.name);
  const mime = normalizeMime(file.type, normalizedName);
  const buffer = Buffer.from(await file.arrayBuffer());
  const variants = await processImageVariants(buffer);
  const originalMime = variants.original.contentType || mime;
  const extension = EXT_BY_MIME[originalMime] ?? EXT_BY_MIME[mime] ?? ".jpg";
  const adapter = getStorageAdapter(event);
  const baseName = normalizedName.replace(extname(normalizedName), "") || "image";

  const [original, thumb, medium] = await Promise.all([
    adapter.upload({
      key: buildObjectKey(baseName, "original", extension),
      body: variants.original.body,
      contentType: originalMime,
    }),
    adapter.upload({
      key: buildObjectKey(baseName, "thumb", ".webp"),
      body: variants.thumb.body,
      contentType: variants.thumb.contentType,
    }),
    adapter.upload({
      key: buildObjectKey(baseName, "medium", ".webp"),
      body: variants.medium.body,
      contentType: variants.medium.contentType,
    }),
  ]);

  return {
    file: {
      ...original,
      width: variants.original.width,
      height: variants.original.height,
      variants: {
        thumb: {
          ...thumb,
          width: variants.thumb.width,
          height: variants.thumb.height,
        },
        medium: {
          ...medium,
          width: variants.medium.width,
          height: variants.medium.height,
        },
      },
    },
  };
}

export async function readLocalStorageFile(
  event: H3Event,
  key: string,
): Promise<{ content: Buffer; contentType: string }> {
  const config = useRuntimeConfig(event);
  if ((config.mvp.storageProvider as string) !== "local") {
    throw createError({ statusCode: 404, statusMessage: "File not found" });
  }

  const decodedKey = decodeURIComponent(key).trim().replace(/^\/+/, "");
  const segments = decodedKey.split(/[\\/]+/).filter(Boolean);
  if (segments.length === 0 || segments.some((segment) => segment === "..")) {
    throw createError({ statusCode: 400, statusMessage: "Invalid file key" });
  }
  const normalizedKey = normalize(segments.join("/"));

  const filePath = join(getStorageBaseDir(event), normalizedKey);

  try {
    const content = await readFile(filePath);
    return {
      content,
      contentType: getContentType(normalizedKey),
    };
  } catch {
    throw createError({ statusCode: 404, statusMessage: "File not found" });
  }
}

export async function getAbFlagsResponse(
  event: H3Event,
  keys: string[],
): Promise<AbFlagsResponse> {
  if (keys.length === 0) {
    throw createError({ statusCode: 400, statusMessage: "keys query parameter is required" });
  }

  const adapter = getAbFlagsAdapter(event);
  const user = await getCurrentUser(event);
  const flags = await adapter.getFlags({
    userId: user?.id ?? null,
    keys,
  });

  if (user?.id) {
    await Promise.all(keys.map((flagKey) => trackAbExposure(event, {
      flagKey,
      userId: user.id,
    })));
  }

  return { flags };
}
