/**
 * CLI tool to manually add a business to monitor
 * Usage: node scripts/add_business.js
 */
require('dotenv').config();
const readline = require('readline');
const { createBusiness } = require('../src/db/queries');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise(resolve => rl.question(q, resolve));

(async () => {
  console.log('\n=== Add Business to ReviewRadar ===\n');

  const name = await ask('Business name: ');
  const ownerTg = await ask('Owner Telegram ID: ');
  const yandexId = await ask('Yandex Maps org ID (leave empty to skip): ');
  const twogisId = await ask('2GIS org ID (leave empty to skip): ');
  const plan = await ask('Plan (trial/basic/pro) [trial]: ') || 'trial';

  const expires = new Date();
  if (plan === 'trial') expires.setDate(expires.getDate() + 7);
  else expires.setMonth(expires.getMonth() + 1);

  const biz = await createBusiness({
    name,
    owner_telegram_id: Number(ownerTg),
    notify_telegram_id: Number(ownerTg),
    yandex_org_id: yandexId || null,
    twogis_org_id: twogisId || null,
    plan,
    plan_expires_at: expires.toISOString()
  });

  console.log('\n✅ Business created:', biz.id);
  rl.close();
})().catch(e => {
  console.error('Error:', e.message);
  process.exit(1);
});
