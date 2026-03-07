import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { StorageAdapter } from './contract';

function normalizeKey(key: string) {
  return key.replace(/^\/+/, '').replace(/\.\./g, '');
}

export function createLocalStorageAdapter(baseDir: string): StorageAdapter {
  const getUrl = (key: string) => `/api/v1/files/${encodeURI(normalizeKey(key))}`;

  return {
    async upload(input) {
      const safeKey = normalizeKey(input.key);
      const targetPath = join(baseDir, safeKey);
      await mkdir(dirname(targetPath), { recursive: true });
      await writeFile(targetPath, input.body);

      return {
        key: safeKey,
        url: getUrl(safeKey),
        contentType: input.contentType,
        size: input.body.byteLength,
      };
    },
    getUrl,
    async delete(key) {
      const safeKey = normalizeKey(key);
      const targetPath = join(baseDir, safeKey);
      await rm(targetPath, { force: true });
    },
  };
}
