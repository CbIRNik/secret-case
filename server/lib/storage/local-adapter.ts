import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { StorageAdapter } from './contract';

function normalizeKey(key: string) {
  return key.replace(/^\/+/, '').replace(/\.\./g, '');
}

export function createLocalStorageAdapter(baseDir: string): StorageAdapter {
  return {
    async uploadObject(input) {
      const safeKey = normalizeKey(input.key);
      const targetPath = join(baseDir, safeKey);
      await mkdir(dirname(targetPath), { recursive: true });
      await writeFile(targetPath, input.body);

      return {
        key: safeKey,
        url: `/api/v1/files/${encodeURI(safeKey)}`,
        contentType: input.contentType,
        size: input.body.byteLength,
      };
    },
  };
}
