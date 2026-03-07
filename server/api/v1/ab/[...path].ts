import { relayAbRequest } from '~~/server/lib/ab/relay';

export default defineEventHandler(async (event) => relayAbRequest(event, { pathPrefix: '/api/v1/ab' }));
