import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, symlinkSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
function run(...args) {
  return spawnSync(process.execPath, ['src/cli.js', ...args], { cwd: root, encoding: 'utf8' });
}
function temp(t, commands, pkg = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'firstrun-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'README.md'), '~~~bash\n' + commands + '\n~~~');
  writeFileSync(join(dir, 'package.json'), JSON.stringify(pkg));
  return dir;
}
const posix = { skip: process.platform === 'win32' };

test('broken sample produces JSON with three errors and one warning', () => {
  const result = run('examples/broken', '--json');
  assert.equal(result.status, 1);
  const report = JSON.parse(result.stdout);
  assert.deepEqual(
    report.findings.map((f) => f.code),
    ['LOCK_MISSING', 'TEMPLATE_MISSING', 'SCRIPT_MISSING', 'NODE_UNDOCUMENTED'],
  );
  assert.equal(report.install, 'not run');
});
test('GitHub annotations include the affected line', () => {
  assert.match(
    run('examples/broken', '--github').stdout,
    /::error file=README.md,line=8::SCRIPT_MISSING/,
  );
});
test('fixed example passes strict mode', () =>
  assert.equal(run('examples/fixed', '--strict').status, 0));
test('warnings fail only in strict mode', (t) => {
  const dir = temp(t, 'npm install', { engines: { node: '>=22' } });
  assert.equal(run(dir).status, 0);
  assert.equal(run(dir, '--strict').status, 1);
});
test('does not invoke README commands or expose template and env values', (t) => {
  const dir = temp(t, 'touch executed\ncp .env.example .env\nnpm install');
  for (const file of ['.env', '.env.example']) writeFileSync(join(dir, file), 'TOP_SECRET=example');
  const result = run(dir, '--json');
  assert.equal(result.status, 0);
  assert.doesNotMatch(result.stdout, /TOP_SECRET/);
  assert.ok(!existsSync(join(dir, 'executed')));
  assert.ok(!existsSync(join(dir, 'package-lock.json')));
});
test('bad flags return a usage error', () => assert.equal(run('--unknown').status, 2));
test('refuses symlinked inputs', posix, (t) => {
  const dir = temp(t, 'npm ci');
  symlinkSync('README.md', join(dir, 'package-lock.json'));
  assert.equal(run(dir).status, 2);
});
test('clean npm ci works with the fixed fixture', posix, () => {
  const result = run('examples/fixed', '--verify-install');
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /npm ci passed/);
});
test('install probe skips lifecycle scripts and leaves source untouched', posix, (t) => {
  const dir = temp(t, 'npm install', {
    name: 'probe',
    version: '1.0.0',
    scripts: { preinstall: 'exit 1' },
  });
  const result = run(dir, '--verify-install');
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.ok(!existsSync(join(dir, 'package-lock.json')));
});
test('invalid lockfile fails a real npm ci without exposing npm logs', posix, (t) => {
  const dir = temp(t, 'npm ci', { name: 'sample', version: '1.0.0' });
  writeFileSync(join(dir, 'package-lock.json'), '{');
  const result = run(dir, '--verify-install');
  assert.equal(result.status, 1);
  assert.match(result.stdout, /INSTALL_FAILED/);
});
test('ambiguous install command is rejected before npm runs', posix, (t) => {
  const dir = temp(t, 'npm ci\nnpm install');
  writeFileSync(join(dir, 'package-lock.json'), '{}');
  assert.match(run(dir, '--verify-install').stdout, /INSTALL_UNCLEAR/);
});
