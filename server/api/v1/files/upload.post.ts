import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import { createError, readMultipartFormData } from 'h3';
import { requireSellerRole } from '~~/server/lib/m1-auth';
import { processImageVariants } from '~~/server/lib/storage/image-processor';
import { getStorageAdapter } from '~~/server/lib/storage';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};
const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

function safeFilename(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9._-]/g, '_');
}

function buildObjectKey(baseName: string, suffix: 'original' | 'thumb' | 'medium', ext: string) {
  const suffixPart = suffix === 'original' ? '' : `-${suffix}`;
  return `uploads/${Date.now()}-${randomUUID()}-${baseName}${suffixPart}${ext}`;
}

function normalizeMime(inputType: string | undefined, filename: string) {
  const fromType = inputType?.toLowerCase() ?? '';
  if (ALLOWED_MIME.has(fromType)) {
    return fromType;
  }

  const fromExt = MIME_BY_EXT[extname(filename).toLowerCase()];
  if (fromExt) {
    return fromExt;
  }

  throw createError({ statusCode: 422, statusMessage: 'Only image uploads are allowed' });
}

export default defineEventHandler(async (event) => {
  await requireSellerRole(event);

  const multipart = await readMultipartFormData(event);
  if (!multipart) {
    throw createError({ statusCode: 400, statusMessage: 'multipart/form-data is required' });
  }

  const filePart = multipart.find((part) => part.name === 'file' && part.filename);
  if (!filePart?.data || !filePart.filename) {
    throw createError({ statusCode: 400, statusMessage: 'file field is required' });
  }

  if (filePart.data.byteLength > MAX_UPLOAD_BYTES) {
    throw createError({ statusCode: 422, statusMessage: 'File is too large' });
  }

  const normalizedName = safeFilename(filePart.filename);
  const mime = normalizeMime(filePart.type, normalizedName);
  const variants = await processImageVariants(Buffer.from(filePart.data));
  const originalMime = variants.original.contentType || mime;
  const extension = EXT_BY_MIME[originalMime] ?? EXT_BY_MIME[mime] ?? '.jpg';
  const adapter = getStorageAdapter(event);

  const baseName = normalizedName.replace(extname(normalizedName), '') || 'image';
  const [original, thumb, medium] = await Promise.all([
    adapter.upload({
      key: buildObjectKey(baseName, 'original', extension),
      body: variants.original.body,
      contentType: originalMime,
    }),
    adapter.upload({
      key: buildObjectKey(baseName, 'thumb', '.webp'),
      body: variants.thumb.body,
      contentType: variants.thumb.contentType,
    }),
    adapter.upload({
      key: buildObjectKey(baseName, 'medium', '.webp'),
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
});
