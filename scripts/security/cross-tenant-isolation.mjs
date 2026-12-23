#!/usr/bin/env node
/**
 * Production RLS / cross-tenant isolation checks (read-only on existing data).
 *
 * Creates ephemeral auth users via service role, runs REST/RPC tests, then deletes them.
 * Requires in .env.local (or environment):
 *   SUPABASE_URL
 *   VITE_SUPABASE_ANON_KEY (or SUPABASE_ANON_KEY)
 *   SUPABASE_SERVICE_ROLE_KEY
 */
import { createClient } from '@supabase/supabase-js';
import { readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, '..', '..');
dotenv.config({ path: join(rootDir, '.env') });
dotenv.config({ path: join(rootDir, '.env.local'), override: true });

const url = process.env.SUPABASE_URL?.trim();
const anonKey =
  process.env.VITE_SUPABASE_ANON_KEY?.trim() || process.env.SUPABASE_ANON_KEY?.trim();
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

function fail(msg) {
  console.error(`FAIL: ${msg}`);
  process.exitCode = 1;
}

function pass(msg) {
  console.log(`OK: ${msg}`);
}

function listExpectedMigrationVersions() {
  const dir = join(rootDir, 'supabase', 'migrations');
  return readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .map((f) => f.replace(/_.*$/, ''))
    .sort();
}

function userClient(accessToken) {
  return createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}

async function main() {
  if (!url || !anonKey || !serviceKey) {
    fail('SUPABASE_URL, VITE_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY are required.');
    return;
  }

  const expectedMigrations = listExpectedMigrationVersions();
  console.log(`Repo migrations: ${expectedMigrations.length} files (latest ${expectedMigrations.at(-1) ?? 'n/a'})`);
  console.log(
    'Note: Compare supabase_migrations.schema_migrations in the Supabase SQL editor to this list (dashboard access required).'
  );

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const stamp = Date.now();
  const password = `IwSecTest!${stamp}`;
  const emailA = `security-a-${stamp}@users.noreply.ironwork.app`;
  const emailB = `security-b-${stamp}@users.noreply.ironwork.app`;
  let userIdA;
  let userIdB;

  const cleanup = async () => {
    for (const id of [userIdA, userIdB]) {
      if (!id) continue;
      const { error } = await admin.auth.admin.deleteUser(id);
      if (error) console.warn(`Cleanup warning for ${id}: ${error.message}`);
    }
  };

  try {
    const { data: createdA, error: errA } = await admin.auth.admin.createUser({
      email: emailA,
      password,
      email_confirm: true,
    });
    if (errA || !createdA.user) throw new Error(errA?.message || 'Could not create user A');
    userIdA = createdA.user.id;

    const { data: createdB, error: errB } = await admin.auth.admin.createUser({
      email: emailB,
      password,
      email_confirm: true,
    });
    if (errB || !createdB.user) throw new Error(errB?.message || 'Could not create user B');
    userIdB = createdB.user.id;

    const { data: sessionA, error: signA } = await admin.auth.signInWithPassword({
      email: emailA,
      password,
    });
    if (signA || !sessionA.session?.access_token) throw new Error(signA?.message || 'Sign-in A failed');
    const { data: sessionB, error: signB } = await admin.auth.signInWithPassword({
      email: emailB,
      password,
    });
    if (signB || !sessionB.session?.access_token) throw new Error(signB?.message || 'Sign-in B failed');

    const clientA = userClient(sessionA.session.access_token);
    const clientB = userClient(sessionB.session.access_token);

    await clientA.from('business_profiles').upsert({
      user_id: userIdA,
      business_name: 'Security Test A',
      email: emailA,
    });

    const { data: jobRow, error: jobErr } = await clientA
      .from('jobs')
      .insert({
        user_id: userIdA,
        customer_name: 'Tenant A Customer',
        job_location: 'Security test site',
        job_type: 'repair',
        asset_or_item_description: 'Test asset',
        requested_work: 'Synthetic isolation test scope',
        status: 'active',
        wo_number: 9001,
        agreement_date: '2025-01-01',
        price: 100,
        price_type: 'fixed',
      })
      .select('id')
      .single();
    if (jobErr || !jobRow) throw new Error(jobErr?.message || 'User A could not insert job');
    const jobId = jobRow.id;
    pass(`User A created job ${jobId}`);

    const { data: crossRead, error: crossReadErr } = await clientB
      .from('jobs')
      .select('id')
      .eq('id', jobId);
    if (crossReadErr) {
      pass(`User B read blocked with error (${crossReadErr.code ?? crossReadErr.message})`);
    } else if (!crossRead?.length) {
      pass('User B cannot read User A job (empty result)');
    } else {
      fail('User B read User A job row');
    }

    const { data: crossUpdate, error: crossUpdateErr } = await clientB
      .from('jobs')
      .update({ customer_name: 'Hijacked' })
      .eq('id', jobId)
      .select('id');
    if (crossUpdateErr) {
      pass(`User B update blocked (${crossUpdateErr.code ?? crossUpdateErr.message})`);
    } else if (!crossUpdate?.length) {
      pass('User B update affected 0 rows');
    } else {
      fail('User B updated User A job');
    }

    const { data: crossDelete, error: crossDeleteErr } = await clientB
      .from('jobs')
      .delete()
      .eq('id', jobId)
      .select('id');
    if (crossDeleteErr) {
      pass(`User B delete blocked (${crossDeleteErr.code ?? crossDeleteErr.message})`);
    } else if (!crossDelete?.length) {
      pass('User B delete affected 0 rows');
    } else {
      fail('User B deleted User A job');
    }

    const { data: rpcCross, error: rpcErr } = await clientB.rpc('list_work_orders_dashboard_page', {
      p_user_id: userIdA,
      p_limit: 10,
      p_cursor_created_at: null,
      p_cursor_id: null,
    });
    if (rpcErr) {
      pass(`RPC cross-tenant call failed or returned none (${rpcErr.code ?? rpcErr.message})`);
    } else if (!rpcCross?.length) {
      pass('RPC with foreign user_id returned no rows for User B');
    } else {
      fail('RPC returned rows for foreign user_id');
    }

    const anonOnly = createClient(url, anonKey);
    const { data: landingLeak, error: landingErr } = await anonOnly
      .from('landing_email_captures')
      .select('email')
      .limit(1);
    if (landingErr || !landingLeak?.length) {
      pass('Anon cannot SELECT landing_email_captures');
    } else {
      fail('Anon SELECT leaked landing_email_captures');
    }

    const { error: landingInsertErr } = await anonOnly
      .from('landing_email_captures')
      .insert({ email: `probe-${stamp}@example.com`, source: 'security_script' });
    if (landingInsertErr) {
      fail(`Expected anon INSERT on landing capture (got ${landingInsertErr.message})`);
    } else {
      pass('Anon INSERT on landing_email_captures allowed (no public SELECT)');
    }
  } catch (e) {
    fail(e instanceof Error ? e.message : String(e));
  } finally {
    await cleanup();
  }

  if (!process.exitCode) {
    console.log('Cross-tenant isolation checks passed.');
  }
}

main();