import { defineEventHandler } from 'h3';
import { getPrismaClient } from '../lib/persistence/prisma-client';

export default defineEventHandler(async () => {
  const checks: any = { uptime_ms: process.uptime() * 1000 };
  // DB check
  try {
    const prisma = getPrismaClient();
    // simple query
    await prisma.$queryRaw`SELECT 1`;
    checks.db = { ok: true };
  } catch (e: any) {
    checks.db = { ok: false, error: e?.message || String(e) };
  }

  const healthy = Object.values(checks).every((v: any) => (v && v.ok) || v === undefined || typeof v === 'number');

  return { status: healthy ? 'ok' : 'degraded', checks };
});
