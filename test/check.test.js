import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../src/check.js';

function scan(shell, pkg = {}, extras = {}) {
  return check({
    'package.json': JSON.stringify(pkg),
    'README.md': '~~~sh\n' + shell + '\n~~~',
    ...extras,
  });
}
const codes = (report) => report.findings.map((f) => f.code);

test('missing inputs and malformed manifests give actionable errors', () => {
  assert.deepEqual(codes(check({})), ['README_MISSING', 'PACKAGE_MISSING']);
  for (const text of ['{', 'null', '[]']) {
    assert.deepEqual(codes(check({ 'README.md': '', 'package.json': text })), ['PACKAGE_INVALID']);
  }
});
test('shell prompts, comments and chained commands preserve line numbers', () => {
  const r = scan('$ npm i && npm run build # compile\r\nnpm start', { scripts: { dev: 'vite' } });
  assert.equal(r.checked, 3);
  assert.deepEqual(
    r.findings.map((f) => f.line),
    [2, 3],
  );
  assert.match(r.findings[1].message, /npm run dev/);
});
test('npm ci accepts package-lock and shrinkwrap', () => {
  assert.deepEqual(codes(scan('npm ci')), ['LOCK_MISSING']);
  for (const name of ['package-lock.json', 'npm-shrinkwrap.json']) {
    assert.deepEqual(codes(scan('npm ci', {}, { [name]: true })), []);
  }
});
test('recognizes npm run-script, npm test and implicit server.js', () => {
  const r = scan(
    'npm start\nnpm run-script dev:web -- --port 3000\nnpm t',
    { scripts: { 'dev:web': 'vite', test: 'node --test' } },
    { 'server.js': true },
  );
  assert.deepEqual(codes(r), []);
  assert.equal(r.checked, 3);
});
test('script names cannot match an inherited property', () => {
  assert.deepEqual(codes(scan('npm run constructor')), ['SCRIPT_MISSING']);
});
test('copy commands use only the named template', () => {
  assert.deepEqual(codes(scan('cp .env.example .env', {}, { '.env.sample': true })), [
    'TEMPLATE_MISSING',
  ]);
  assert.deepEqual(codes(scan('copy .env.sample .env', {}, { '.env.sample': true })), []);
});
test('warns on package manager and Node prerequisite mismatches', () => {
  assert.deepEqual(
    codes(scan('npm install', { packageManager: 'pnpm@10', engines: { node: '>=22' } })),
    ['MANAGER_MISMATCH', 'NODE_UNDOCUMENTED'],
  );
});
test('plain and inline commands count, non-shell examples do not', () => {
  const r = scan('npm start', {}, { 'README.md': 'npm start\n~~~js\nnpm start\n~~~\n\x60npm test\x60' });
  assert.deepEqual(codes(r), ['SCRIPT_MISSING', 'SCRIPT_MISSING']);
  assert.deepEqual(
    r.steps.map((s) => s.line),
    [1, 5],
  );
});
test('skips nested directories, optional scripts and workspace selectors', () => {
  const r = scan(
    'npm i\nnpm run build --if-present\nnpm run serve -w app\ncd frontend && npm run absent',
  );
  assert.equal(r.checked, 1);
  assert.deepEqual(codes(r), ['DIRECTORY_CHANGED']);
});
test('supports backtick fences and CRLF', () => {
  const fence = '\x60'.repeat(3);
  const r = scan('', {}, { 'README.md': fence + 'bash\r\nnpm start\r\n' + fence });
  assert.deepEqual(codes(r), ['SCRIPT_MISSING']);
});
test('follows a simple clone and cd into the repository', () => {
  const r = scan('git clone https://example.org/owner/repo.git\ncd repo\nnpm start');
  assert.deepEqual(codes(r), ['SCRIPT_MISSING']);
});
