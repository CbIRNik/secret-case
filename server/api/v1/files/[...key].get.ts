import { readFile } from 'node:fs/promises';
import { join, normalize } from 'node:path';
import { createError, getRouterParam, setHeader } from 'h3';
import { getStorageBaseDir } from '~~/server/lib/storage';

function getContentType(key: string) {
  if (key.endsWith('.png')) return 'image/png';
  if (key.endsWith('.jpg') || key.endsWith('.jpeg')) return 'image/jpeg';
  if (key.endsWith('.webp')) return 'image/webp';
  if (key.endsWith('.gif')) return 'image/gif';
  if (key.endsWith('.svg')) return 'image/svg+xml';
  if (key.endsWith('.txt')) return 'text/plain; charset=utf-8';
  if (key.endsWith('.json')) return 'application/json; charset=utf-8';
  return 'application/octet-stream';
}

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event);
  if ((config.mvp.storageProvider as string) !== 'local') {
    throw createError({ statusCode: 404, statusMessage: 'File not found' });
  }

  const keyParam = getRouterParam(event, 'key');
  if (!keyParam) {
    throw createError({ statusCode: 400, statusMessage: 'Missing file key' });
  }

  const decodedKey = decodeURIComponent(keyParam).replace(/^\/+/, '');
  const normalizedKey = normalize(decodedKey).replace(/^(\.\.(\/|\\|$))+/, '');
  if (!normalizedKey || normalizedKey.includes('..')) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid file key' });
  }

  const baseDir = getStorageBaseDir(event);
  const filePath = join(baseDir, normalizedKey);

  try {
    const content = await readFile(filePath);
    setHeader(event, 'Content-Type', getContentType(normalizedKey));
    setHeader(event, 'Cache-Control', 'public, max-age=300');
    return content;
  } catch {
    throw createError({ statusCode: 404, statusMessage: 'File not found' });
  }
});
