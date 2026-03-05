import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import { createError, readBody } from 'h3';
import { requireSellerRole } from '~~/server/lib/m1-auth';
import { getStorageAdapter } from '~~/server/lib/storage';

interface Body {
  filename: string;
  contentBase64: string;
  contentType?: string;
}

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

function safeFilename(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9._-]/g, '_');
}

function decodeBase64Payload(contentBase64: string) {
  const normalized = contentBase64.trim();
  if (!normalized) {
    throw createError({ statusCode: 422, statusMessage: 'Upload body is empty' });
  }

  const buffer = Buffer.from(normalized, 'base64');
  if (!buffer.byteLength) {
    throw createError({ statusCode: 422, statusMessage: 'Upload body is empty' });
  }

  const roundtrip = buffer.toString('base64').replace(/=+$/, '');
  const incoming = normalized.replace(/=+$/, '');
  if (roundtrip !== incoming) {
    throw createError({ statusCode: 422, statusMessage: 'Invalid base64 payload' });
  }

  return buffer;
}

export default defineEventHandler(async (event) => {
  await requireSellerRole(event);
  const body = await readBody<Body>(event);

  if (!body.filename || !body.contentBase64) {
    throw createError({ statusCode: 400, statusMessage: 'filename and contentBase64 are required' });
  }

  const safeName = safeFilename(body.filename);
  const extension = extname(safeName) || '.bin';
  const buffer = decodeBase64Payload(body.contentBase64);

  if (buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw createError({ statusCode: 422, statusMessage: 'File is too large' });
  }

  const key = `uploads/${Date.now()}-${randomUUID()}-${safeName}${safeName.endsWith(extension) ? '' : extension}`;
  const adapter = getStorageAdapter(event);
  const uploaded = await adapter.uploadObject({
    key,
    body: buffer,
    contentType: body.contentType || 'application/octet-stream',
  });

  return {
    file: uploaded,
  };
});
