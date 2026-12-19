#!/usr/bin/env node
// Seed the SwasthQueue demo database with SYNTHETIC data only:
//  - staffCodes/DEMO-STAFF-2026 = true
//  - 4 demo hospitals around Sangli/Miraj/Kolhapur/Pune
//  - 20 demo patients "Demo Patient 1..20"
//
// Usage:
//   node scripts/seed.mjs
//   node scripts/seed.mjs https://<your-db>.firebaseio.com
//
// Auth: REST with a database secret is NOT available on new projects, so this
// script instead PATCHes with a Firebase Admin-style access token if provided,
// or falls back to writing through the REST API with `?auth=<secret>` when the
// env var FIREBASE_DATABASE_SECRET is set. The simplest supported path for a
// hackathon demo: temporarily set rules to "test mode" (read/write true), run
// this script (it then patches data as anonymous REST), then re-publish the
// real rules. See README for the exact steps.

const DB_URL = process.argv[2] || process.env.FIREBASE_DATABASE_URL || 'https://health-962a2-default-rtdb.firebaseio.com';
const SECRET = process.env.FIREBASE_DATABASE_SECRET || null;

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const { STAFF_CODE, DEMO_HOSPITALS, DEMO_PATIENTS } = JSON.parse(readFileSync(join(here, 'seed.json'), 'utf8'));

function url(path) {
  const base = DB_URL.replace(/\/$/, '');
  return `${base}/${path}.json${SECRET ? `?auth=${SECRET}` : ''}`;
}

async function patch(path, body) {
  const res = await fetch(url(path), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${path} -> HTTP ${res.status}: ${text}`);
  }
  return res.json();
}

async function main() {
  console.log(`Seeding ${DB_URL} with SYNTHETIC demo data…`);

  await patch('staffCodes', { [STAFF_CODE]: true });
  console.log(`✅ staffCodes/${STAFF_CODE}`);

  const hospitals = {};
  for (const h of DEMO_HOSPITALS) {
    const { id, ...rest } = h;
    hospitals[id] = rest;
    hospitals[id].hospitalIdExists = undefined;
  }
  await patch('hospitals', hospitals);
  console.log(`✅ hospitals (${DEMO_HOSPITALS.length} demo hospitals)`);

  const patients = {};
  for (const p of DEMO_PATIENTS) patients[p.usid] = p;
  await patch('patients', patients);
  console.log(`✅ patients (${DEMO_PATIENTS.length} demo patients)`);

  console.log('Done. Remember: demo data only — do not connect to real hospital data.');
}

main().catch((e) => {
  console.error('❌ Seed failed:', e.message);
  console.error('If you got "permission_denied": the security rules are blocking anonymous REST writes.');
  console.error('Follow the README section "Seed demo data" (temporarily switch to test-mode rules).');
  process.exit(1);
});
