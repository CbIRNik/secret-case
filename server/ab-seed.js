// Simple seed script to register event types and metrics in AB platform via direct AB API base URL
// Usage: AB_PLATFORM_BASE_URL=http://localhost:8080 AB_PLATFORM_ENABLED=true node server/ab-seed.js

const fetch = global.fetch || require('node-fetch');
const BASE = process.env.AB_PLATFORM_BASE_URL;
if (!BASE) {
  console.error('AB_PLATFORM_BASE_URL is required');
  process.exit(1);
}

async function upsertEventType(key, displayName) {
  const url = `${BASE.replace(/\/$/, '')}/events.v1.EventsService/UpsertEventType`;
  const body = { event_type_key: key, name: displayName };
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  console.log('UpsertEventType', key, res.status);
}

async function main() {
  const eventTypes = [
    ['spin_completed', 'Spin completed'],
    ['wallet_topup', 'Wallet topup'],
    ['gift_redeemed', 'Gift redeemed'],
    ['promo_applied', 'Promo applied'],
    ['group_draw_joined', 'Group draw joined'],
  ];

  for (const [k, n] of eventTypes) {
    try {
      await upsertEventType(k, n);
    } catch (e) {
      console.error('failed', k, e?.message ?? e);
    }
  }

  console.log('Done.');
}

main().catch((e) => { console.error(e); process.exit(1); });