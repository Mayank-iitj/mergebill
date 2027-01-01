#!/usr/bin/env node
// Writes apps/web/.env.production from the build environment for AWS Amplify.
//
// Amplify Hosting makes console environment variables available to the build
// step, but not to the Next.js render runtime. For a monorepo SSR app, Amplify
// expects those runtime variables to be present in `<appRoot>/.env.production`
// at build time: https://docs.aws.amazon.com/amplify/hosting/userguide/ssr-environment-variables.html
//
// Only the variables MergeBill reads are copied. Values are never printed.
// The file is git-ignored and is regenerated on every Amplify build so a
// redeploy cannot inherit a stale value from an earlier build.

import { existsSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const target = path.join(repoRoot, 'apps', 'web', '.env.production');

/** Read at build time (inlined into the client bundle and metadata). */
const PUBLIC_VARS = ['NEXT_PUBLIC_SITE_URL'];
/** Read per request by route handlers and server components. */
const SERVER_VARS = ['MERGEBILL_API_KEY', 'STRIPE_SECRET_KEY', 'STRIPE_PRICE_TEAM', 'STRIPE_PRICE_SCALE'];

function quote(value) {
  if (/^[A-Za-z0-9_./:@+-]+$/.test(value)) return value;
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, '\\n').replace(/\r/g, '')}"`;
}

const lines = [];
const written = [];
const skipped = [];

for (const name of [...PUBLIC_VARS, ...SERVER_VARS]) {
  const raw = process.env[name];
  let value = typeof raw === 'string' ? raw.trim() : '';
  if (name === 'NEXT_PUBLIC_SITE_URL') value = value.replace(/\/+$/, '');
  if (!value) {
    skipped.push(name);
    continue;
  }
  lines.push(`${name}=${quote(value)}`);
  written.push(name);
}

if (lines.length === 0) {
  if (existsSync(target)) rmSync(target);
  console.log('[amplify-env] No deployment variables set. apps/web/.env.production not written; the app runs in open demo mode.');
} else {
  writeFileSync(target, `${lines.join('\n')}\n`, { mode: 0o600 });
  console.log(`[amplify-env] Wrote apps/web/.env.production with: ${written.join(', ')}`);
}
if (skipped.length > 0) {
  console.log(`[amplify-env] Not set (skipped): ${skipped.join(', ')}`);
}
