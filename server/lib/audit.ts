import fs from 'fs';
import path from 'path';

const AUDIT_PATH = path.resolve(process.cwd(), 'server', 'logs', 'audit.log');

function ensureDir() {
  const dir = path.dirname(AUDIT_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

export async function appendAudit(entry: { action: string; actorId?: string; resource?: string; meta?: any }) {
  ensureDir();
  const line = JSON.stringify({ ts: new Date().toISOString(), ...entry }) + '\n';
  return fs.promises.appendFile(AUDIT_PATH, line, { encoding: 'utf8' });
}

export function auditSync(entry: { action: string; actorId?: string; resource?: string; meta?: any }) {
  ensureDir();
  const line = JSON.stringify({ ts: new Date().toISOString(), ...entry }) + '\n';
  return fs.appendFileSync(AUDIT_PATH, line, { encoding: 'utf8' });
}
