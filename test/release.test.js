import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../src/check.js';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const scan = (text, pkg = {}, extra = {}) =>
  check({ 'package.json': JSON.stringify(pkg), 'README.md': text, ...extra });
const block = (cmd) => '~~~sh\n' + cmd + '\n~~~';
const codes = (r) => r.findings.map((f) => f.code);
const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));

for (const name of ['Readme.md', 'readme.md', 'ReAdMe.MD', 'ReadMe.markdown', 'README']) {
  test('preserves guide path in annotations for ' + name, (t) => {
    const root = mkdtempSync(join(tmpdir(), 'guide-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    writeFileSync(join(root, name), 'Please run `npm run absent` now.');
    writeFileSync(join(root, 'package.json'), '{}');
    const r = spawnSync(process.execPath, [cli, root, '--github'], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.ok(r.stdout.includes('file=' + name + ',line=1::SCRIPT_MISSING'));
  });
}
test('canonical README wins consistently over a second guide', () => {
  assert.equal(scan('npm i', {}, { 'readme.md': 'npm start' }).status, 'checked');
});
test('code, inline, plain and table commands report their original lines', () => {
  const r = scan(
    [
      block('npm run typo'),
      'Run `npm run typo` now.',
      'Please run npm run typo.',
      '| Command | Purpose |',
      '| --- | --- |',
      '| `npm run typo` | Develop |',
    ].join('\n'),
  );
  assert.deepEqual(
    r.findings.map((f) => f.line),
    [2, 4, 5, 8],
  );
  assert.deepEqual(
    r.steps.map((s) => s.format),
    ['block', 'inline', 'plain', 'table'],
  );
});
test('script-name tables check entries and ignore description cells', () => {
  const r = scan('Script | Action\n--- | ---\n`dev` | Starts server\n`build` | Uses `npm run example`', {
    scripts: { dev: 'vite' },
  });
  assert.equal(r.checked, 2);
  assert.deepEqual(codes(r), ['SCRIPT_MISSING']);
  assert.equal(r.findings[0].line, 4);
});
test('negative guidance and comments are not instructions', () => {
  const r = scan(
    'Never use `npm run bad`. Use `npm i`.\n<!--\n`npm run hidden`\n-->\nDo not run npm run old.',
  );
  assert.equal(r.checked, 1);
  assert.deepEqual(codes(r), []);
});
test('an app created across code blocks is independent of this repository', () => {
  const r = scan(
    [
      block('mkdir test\ncd test'),
      block('npm init sample'),
      block('npm start'),
      block('npm run dev'),
      '## Local development',
      block('npm run missing'),
    ].join('\n'),
  );
  assert.equal(r.skipped.length, 3);
  assert.equal(r.checked, 1);
  assert.deepEqual(codes(r), ['SCRIPT_MISSING']);
  assert.match(r.findings[0].message, /missing/);
});
test('clone flags can follow the source URL', () => {
  const r = scan(
    block('git clone https://example.com/demo.git --depth 1 && cd demo') + '\n' + block('npm i'),
  );
  assert.equal(r.localChecked, 1);
  assert.equal(r.skipped.length, 0);
});
test('dependency names are separate from instructions for contributors', () => {
  const r = scan(block('npm install @org/pkg@latest\nnpm i external -g'), { name: '@org/pkg' });
  assert.equal(r.checked, 1);
  assert.equal(r.packageChecks, 1);
  assert.equal(r.localChecked, 0);
  assert.equal(r.status, 'unassessed');
  assert.equal(r.coverage, 50);
});
test('zero steps have no percentage and a separate exit code', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'guide-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, 'README.md'), 'Follow [this guide](https://example.org).');
  writeFileSync(join(root, 'package.json'), '{}');
  for (const flags of [[], ['--strict']]) {
    const p = spawnSync(process.execPath, [cli, root, '--json', ...flags], { encoding: 'utf8' });
    assert.equal(p.status, 3);
    assert.equal(JSON.parse(p.stdout).coverage, null);
  }
});
for (const [manager, lock] of [
  ['yarn', 'yarn.lock'],
  ['pnpm', 'pnpm-lock.yaml'],
  ['bun', 'bun.lock'],
]) {
  test(manager + ' install checks lock and scripts without adding npm probes', () => {
    const text = block(manager + ' install --frozen-lockfile\n' + manager + ' run dev');
    const pkg = { scripts: { dev: 'vite' } };
    assert.deepEqual(codes(scan(text, pkg)), ['LOCK_MISSING']);
    const r = scan(text, pkg, { [lock]: true });
    assert.equal(r.localChecked, 2);
    assert.deepEqual(r.installs, []);
    assert.deepEqual(codes(r), []);
  });
}
test('detects linked requirements, LTS labels and support policies', () => {
  for (const phrase of [
    '[Node.js](https://nodejs.org/) >= 20.4',
    'Node.js LTS 20',
    'Node.js supports current and LTS releases',
  ]) {
    const r = scan(phrase + '\n' + block('npm i'), { engines: { node: '>=20' } });
    assert.deepEqual(codes(r), []);
  }
});
test('simple lower-bound conflict is reported, a version switch is qualified', () => {
  const pkg = { engines: { node: '>=24' }, scripts: { setup: 'node main.js' } };
  const md = 'Node.js 18 or newer\n' + block('npm run setup');
  assert.deepEqual(codes(scan(md, pkg)), ['NODE_VERSION_REVIEW']);
  pkg.scripts.setup = 'git checkout v1 && npm ci';
  assert.ok(scan(md, pkg).node.comparison);
});
test('missing templates and scripts include targeted fixes', () => {
  const r = scan(
    block('cp .env.example .env\nnpm start'),
    { scripts: { dev: 'vite' } },
    { '.env.sample': true },
  );
  assert.match(r.findings[0].message, /\.env\.sample/);
  assert.match(r.findings[1].message, /npm run dev/);
});
test('variable-prefixed commands work without including values in JSON', () => {
  const r = scan(
    block(
      'DEBUG=secret npm run dev\nSET DEBUG=secret & npm run dev\n$ENV:DEBUG = "secret"; npm run dev',
    ),
    { scripts: { dev: 'node main.js' } },
  );
  assert.equal(r.localChecked, 3);
  assert.doesNotMatch(JSON.stringify(r), /secret/);
});
test('external commands remain visible as skipped steps', () => {
  const r = scan(
    block('npm ci && npx prisma generate && node server.js'),
    {},
    { 'package-lock.json': true },
  );
  assert.equal(r.status, 'partial');
  assert.equal(r.coverage, 33);
  assert.equal(r.detected, 3);
});
test('plain install instructions distinguish consumers from local setup', () => {
  const r = scan('Run npm install demo-app to get started.', { name: 'demo-app' });
  assert.equal(r.packageChecks, 1);
  assert.equal(r.status, 'unassessed');
});
test('hypothetical documentation examples do not trigger an error', () => {
  const r = scan('If a README says `npm start`, verify the script.\n' + block('npm install'));
  assert.equal(r.localChecked, 1);
  assert.equal(r.status, 'checked');
});
