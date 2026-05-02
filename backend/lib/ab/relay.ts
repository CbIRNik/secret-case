import { createError, getMethod, getQuery, readBody, setResponseStatus, type H3Event } from 'h3';
import { getAbPlatformBaseUrl, isAbPlatformEnabled } from './runtime';
import { writeAuditLog } from '~~/backend/lib/audit';
import { AB_ACTOR_ROLES_HEADER, AB_ACTOR_USER_ID_HEADER } from './headers';

interface RelayOptions {
  pathPrefix: string;
}

export async function relayAbRequest(event: H3Event, options: RelayOptions) {
  if (!isAbPlatformEnabled(event)) {
    throw createError({ statusCode: 503, statusMessage: 'AB platform disabled' });
  }

  const baseUrl = getAbPlatformBaseUrl(event).replace(/\/$/, '');
  if (!baseUrl) {
    throw createError({ statusCode: 503, statusMessage: 'AB platform url is not configured' });
  }

  const method = getMethod(event);
  const rawPath = event.context.params?.path;
  const grpcPath = Array.isArray(rawPath) ? rawPath.join('/') : rawPath || '';
  const url = `${baseUrl}/${grpcPath}`;

  const actorUserId = event.node.req.headers[AB_ACTOR_USER_ID_HEADER];
  const actorRoles = event.node.req.headers[AB_ACTOR_ROLES_HEADER];

  try {
    const body = method === 'GET' ? undefined : await readBody(event);
    const response = await $fetch.raw(url, {
      method,
      query: getQuery(event),
      body,
      ignoreResponseError: true,
      headers: {
        'content-type': 'application/json',
        ...(typeof actorUserId === 'string' ? { [AB_ACTOR_USER_ID_HEADER]: actorUserId } : {}),
        ...(typeof actorRoles === 'string' ? { [AB_ACTOR_ROLES_HEADER]: actorRoles } : {}),
      },
    });

    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method.toUpperCase())) {
      await writeAuditLog(event, {
        action: 'CONFIG_CHANGE',
        entityType: 'AB_PLATFORM',
        entityId: grpcPath || '/',
        userId: typeof actorUserId === 'string' ? actorUserId : null,
        diff: {
          method,
          query: getQuery(event),
          body,
        },
      });
    }

    setResponseStatus(event, response.status);
    return response._data;
  } catch (error) {
    throw createError({
      statusCode: 502,
      statusMessage: `ab relay unavailable for ${options.pathPrefix}`,
      data: error,
    });
  }
}
