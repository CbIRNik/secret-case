import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { StorageAdapter } from './contract';

export interface S3StorageConfig {
  endpoint?: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle: boolean;
  publicBaseUrl?: string;
}

function buildPublicUrl(config: S3StorageConfig, key: string) {
  if (config.publicBaseUrl) {
    const base = config.publicBaseUrl.replace(/\/+$/, '');
    return `${base}/${encodeURI(key)}`;
  }

  if (config.endpoint) {
    const endpoint = config.endpoint.replace(/\/+$/, '');
    return `${endpoint}/${config.bucket}/${encodeURI(key)}`;
  }

  return `https://${config.bucket}.s3.${config.region}.amazonaws.com/${encodeURI(key)}`;
}

export function createS3StorageAdapter(config: S3StorageConfig): StorageAdapter {
  const client = new S3Client({
    endpoint: config.endpoint || undefined,
    region: config.region,
    forcePathStyle: config.forcePathStyle,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });

  return {
    async upload(input) {
      await client.send(
        new PutObjectCommand({
          Bucket: config.bucket,
          Key: input.key,
          Body: input.body,
          ContentType: input.contentType,
        }),
      );

      return {
        key: input.key,
        url: buildPublicUrl(config, input.key),
        contentType: input.contentType,
        size: input.body.byteLength,
      };
    },
    getUrl(key) {
      return buildPublicUrl(config, key);
    },
    async delete(key) {
      await client.send(
        new DeleteObjectCommand({
          Bucket: config.bucket,
          Key: key,
        }),
      );
    },
  };
}
