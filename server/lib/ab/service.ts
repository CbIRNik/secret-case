import type { H3Event } from 'h3';
import { ABPlatformApi, type AuthRole } from '~~/core/api/ab-platform';
import { ABTestService } from '~~/core/services/ABTestService';

function normalizeRoles(header?: string): AuthRole[] {
  if (!header) {
    return [];
  }

  const supportedRoles: AuthRole[] = ['ADMIN', 'EXPERIMENTER', 'APPROVER', 'VIEWER', 'REVIEW_SERVICE'];
  return header
    .split(',')
    .map((role) => role.trim().toUpperCase())
    .filter((role): role is AuthRole => supportedRoles.includes(role as AuthRole));
}

export function createServerAbTestService(event: H3Event) {
  const service = new ABTestService(new ABPlatformApi('/api/ab'));
  const actorUserId = event.node.req.headers['x-ab-actor-user-id'];
  const actorRoles = event.node.req.headers['x-ab-actor-roles'];

  if (typeof actorUserId === 'string' && actorUserId.trim().length > 0) {
    service.setActor(actorUserId, normalizeRoles(typeof actorRoles === 'string' ? actorRoles : undefined));
  }

  return service;
}
