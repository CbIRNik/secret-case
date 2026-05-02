import { createError } from 'h3';
import type { H3Event } from 'h3';
import type { StorageAdapter } from './contract';
import { createLocalStorageAdapter } from './local-adapter';
import { createS3StorageAdapter } from './s3-adapter';

let cachedDriver: string | null = null;
let cachedAdapter: StorageAdapter | null = null;

function resolveRuntimeConfig(event?: H3Event) {
  return event ? useRuntimeConfig(event) : useRuntimeConfig();
}

export function getStorageBaseDir(event?: H3Event) {
  const config = resolveRuntimeConfig(event);
  return config.mvp.storageLocalDir as string;
}

export function getStorageAdapter(event?: H3Event): StorageAdapter {
  const config = resolveRuntimeConfig(event);
  const driver = config.mvp.storageProvider as string;

  if (cachedAdapter && cachedDriver === driver) {
    return cachedAdapter;
  }

  if (driver === 's3') {
    const bucket = config.mvp.s3Bucket as string;
    const accessKeyId = config.mvp.s3AccessKeyId as string;
    const secretAccessKey = config.mvp.s3SecretAccessKey as string;
    if (!bucket || !accessKeyId || !secretAccessKey) {
      throw createError({
        statusCode: 500,
        statusMessage: 'S3 storage is enabled but credentials are missing',
      });
    }

    cachedDriver = driver;
    cachedAdapter = createS3StorageAdapter({
      endpoint: (config.mvp.s3Endpoint as string) || undefined,
      region: config.mvp.s3Region as string,
      bucket,
      accessKeyId,
      secretAccessKey,
      forcePathStyle: (config.mvp.s3ForcePathStyle as string) === 'true',
      publicBaseUrl: (config.mvp.s3PublicBaseUrl as string) || undefined,
    });
    return cachedAdapter;
  }

  cachedDriver = 'local';
  cachedAdapter = createLocalStorageAdapter(config.mvp.storageLocalDir as string);
  return cachedAdapter;
}
