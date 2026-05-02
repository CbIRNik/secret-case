import { createError, getRouterParam, readBody } from 'h3';
import type { H3Event } from 'h3';
import { z } from 'zod';

const noHtmlPattern = /^[^<>]*$/;

export const idSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9:_-]+$/);

export const promoCodeSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9_-]+$/);

export const plainTextSchema = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .regex(noHtmlPattern, 'HTML tags are not allowed');

export async function readValidatedBody<TSchema extends z.ZodTypeAny>(
  event: H3Event,
  schema: TSchema,
): Promise<z.output<TSchema>> {
  const body = await readBody(event);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw createError({
      statusCode: 422,
      statusMessage: 'Invalid request body',
      data: {
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
  }
  return parsed.data;
}

export function requireRouterParam(event: H3Event, key: string) {
  const parsed = idSchema.safeParse(getRouterParam(event, key));
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: `Invalid ${key}` });
  }
  return parsed.data;
}
