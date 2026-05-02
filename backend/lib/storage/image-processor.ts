import sharp from 'sharp';

export interface ProcessedImageVariant {
  suffix: 'original' | 'thumb' | 'medium';
  body: Buffer;
  contentType: string;
  width: number;
  height: number;
}

export interface ProcessedImageSet {
  original: ProcessedImageVariant;
  thumb: ProcessedImageVariant;
  medium: ProcessedImageVariant;
}

function normalizeOriginalContentType(format: string | undefined) {
  if (format === 'jpeg' || format === 'jpg') {
    return 'image/jpeg';
  }

  if (format === 'png' || format === 'webp' || format === 'gif') {
    return `image/${format}`;
  }

  return 'image/jpeg';
}

async function toVariant(input: Buffer, maxSize: number, suffix: 'thumb' | 'medium') {
  const resized = await sharp(input)
    .rotate()
    .resize(maxSize, maxSize, {
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });

  return {
    suffix,
    body: resized.data,
    contentType: 'image/webp',
    width: resized.info.width,
    height: resized.info.height,
  } satisfies ProcessedImageVariant;
}

export async function processImageVariants(input: Buffer): Promise<ProcessedImageSet> {
  const originalImage = await sharp(input).rotate().toBuffer({ resolveWithObject: true });
  const [thumb, medium] = await Promise.all([
    toVariant(input, 200, 'thumb'),
    toVariant(input, 600, 'medium'),
  ]);

  return {
    original: {
      suffix: 'original',
      body: originalImage.data,
      contentType: normalizeOriginalContentType(originalImage.info.format),
      width: originalImage.info.width,
      height: originalImage.info.height,
    },
    thumb,
    medium,
  };
}
