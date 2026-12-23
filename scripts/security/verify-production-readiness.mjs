#!/usr/bin/env node
/**
 * Non-destructive production configuration checks (no secrets printed).
 */
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, '..', '..');
dotenv.config({ path: join(rootDir, '.env') });
dotenv.config({ path: join(rootDir, '.env.local'), override: true });

const APP_ORIGIN = process.env.APP_BASE_URL?.trim() || 'https://ironwork.app';

const requiredRuntime = [
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'DOCUSEAL_API_KEY',
  'DOCUSEAL_WEBHOOK_HEADER_NAME',
  'DOCUSEAL_WEBHOOK_HEADER_VALUE',
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
];

async function head(path) {
  const res = await fetch(`${APP_ORIGIN}${path}`, { method: 'GET', redirect: 'follow' });
  return { status: res.status, contentType: res.headers.get('content-type') || '' };
}

async function post(path, body = '{}') {
  const res = await fetch(`${APP_ORIGIN}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });
  return { status: res.status, contentType: res.headers.get('content-type') || '' };
}

function checkLocalEnv() {
  let ok = true;
  for (const name of requiredRuntime) {
    const set = Boolean(process.env[name]?.trim());
    console.log(`${set ? 'OK' : 'MISSING'} env ${name}`);
    if (!set) ok = false;
  }
  const umami = process.env.VITE_UMAMI_WEBSITE_ID?.trim();
  console.log(`${umami ? 'OK' : 'MISSING'} env VITE_UMAMI_WEBSITE_ID (Docker build arg for prod)`);
  return ok && Boolean(umami);
}

function checkBuiltIndexHtml() {
  const distIndex = join(rootDir, 'dist', 'index.html');
  if (!existsSync(distIndex)) {
    console.log('SKIP dist/index.html (run npm run build to verify Umami injection locally)');
    return true;
  }
  const html = readFileSync(distIndex, 'utf8');
  if (html.includes('%VITE_UMAMI_WEBSITE_ID%')) {
    console.log('FAIL dist/index.html still contains Umami placeholder');
    return false;
  }
  if (!html.includes('cloud.umami.is/script.js')) {
    console.log('WARN dist/index.html has no Umami script (ID may be unset at build)');
    return true;
  }
  console.log('OK dist/index.html Umami placeholder substituted or script removed');
  return true;
}

async function checkOriginResponses() {
  let ok = true;
  const probes = [
    ['/.git/config', 404],
    ['/work-orders', 200],
    ['/api/pdf/health', 200],
  ];
  for (const [path, expect] of probes) {
    const { status, contentType } = await head(path);
    const match = status === expect;
    console.log(`${match ? 'OK' : 'WARN'} GET ${path} -> ${status} (${contentType}) expected ${expect}`);
    if (path === '/.git/config' && status === 200) ok = false;
  }

  const stripeHook = await post('/api/stripe/webhook');
  console.log(
    `${stripeHook.status === 400 ? 'OK' : 'WARN'} POST /api/stripe/webhook -> ${stripeHook.status} (expect 400 without signature)`
  );

  const docuHook = await post('/api/webhooks/docuseal');
  console.log(
    `${docuHook.status === 401 ? 'OK' : 'WARN'} POST /api/webhooks/docuseal -> ${docuHook.status} (expect 401 without header)`
  );

  return ok;
}

const envOk = checkLocalEnv();
const htmlOk = checkBuiltIndexHtml();
const originOk = await checkOriginResponses();

if (!envOk || !htmlOk || !originOk) {
  process.exitCode = 1;
  console.log('\nOne or more readiness checks failed or prod still serves SPA for /.git paths until deploy.');
} else {
  console.log('\nLocal readiness checks passed (production path probes depend on deployed revision).');
}