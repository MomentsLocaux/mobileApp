import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const cli = fileURLToPath(new URL('./run.mjs', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [cli, ...args], {
  env: { EXPO_PUBLIC_SUPABASE_URL: '', SUPABASE_SERVICE_ROLE_KEY: '' },
  cwd: tmpdir(),
  encoding: 'utf8',
});

test('preview is offline and reports its target', () => {
  const result = run('preview');
  assert.equal(result.status, 0, result.stderr);
  const plan = JSON.parse(result.stdout);
  assert.equal(plan.writes, false);
  assert.equal(plan.environment, 'production');
});

test('seed rejects missing or mismatched confirmation before connecting', () => {
  for (const args of [[], ['--yes', 'wrong'], ['--yes', 'home-seed-fontoy', 'extra']]) {
    const result = run('seed', ...args);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Écriture en production bloquée/);
  }
});
