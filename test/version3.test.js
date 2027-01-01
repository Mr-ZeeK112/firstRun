import test from 'node:test';
import assert from 'node:assert/strict';
import { scan, wanted } from '../src/project.js';
import { github, parseRepo } from '../src/github.js';
import { badge, reportText } from '../src/output.js';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

function invoke(...args) {
  return spawnSync(process.execPath, ['src/cli.js', ...args], {
    encoding: 'utf8',
    cwd: fileURLToPath(new URL('../', import.meta.url)),
  });
}
function tmp(t) {
  const folder = mkdtempSync(join(tmpdir(), 'fr3-'));
  t.after(() => rmSync(folder, { force: true, recursive: true }));
  return folder;
}
const py = {
  'README.rst': 'Setup\n~~~~~~~~\n\n   $ python3 -m pip install -r requirements.txt\n   $ python app.py',
  'app.py': true,
  'requirements.txt': true,
};

test('separate contributor guides retain real line locations', () => {
  const r = scan({
    'Readme.md': 'See contributing',
    'docs/development.md': 'Local\nRun `npm run bad`.',
    'package.json': '{}',
  });
  assert.deepEqual(r.documents, ['Readme.md', 'docs/development.md']);
  assert.equal(r.findings[0].file, 'docs/development.md');
  assert.equal(r.findings[0].line, 2);
});
test('Python supports reStructuredText section headings and requirements', () => {
  const r = scan(py);
  assert.equal(r.localChecked, 2);
  assert.equal(r.status, 'checked');
});
test('Python package names are distinct from setup', () => {
  const r = scan({
    'README.md': '~~~sh\npip install demo-lib\n~~~',
    'pyproject.toml': '[project]\nname = "Demo_Lib"\nrequires-python = ">=3.11"',
  });
  assert.equal(r.packageChecks, 1);
  assert.equal(r.status, 'unassessed');
  assert.equal(r.python.requires, '>=3.11');
});
test('a missing requirements file is flagged on the correct line', () => {
  const r = scan({ ...py, 'README.rst': 'Install\nRun `pip install -r test.txt`.' });
  assert.equal(r.findings[0].code, 'REQUIREMENTS_MISSING');
  assert.equal(r.findings[0].line, 2);
});
test('a tutorial that changes folder stays outside the root check', () => {
  const r = scan({
    ...py,
    'README.rst': 'From the `docs` directory:\n~~~sh\npip install -r unknown.txt\n~~~',
  });
  assert.equal(r.status, 'unassessed');
  assert.equal(r.skipped.length, 1);
});
test('mixed projects retain two sets of local checks', () => {
  const r = scan({ ...py, 'package.json': '{}', 'CONTRIBUTING.md': 'npm install' });
  assert.equal(r.localChecked, 3);
  assert.equal(r.ecosystem, 'Node.js + Python');
});
test('non-script binaries invoked with pnpm are skipped', () => {
  const r = scan({ 'README.md': '~~~sh\npnpm vitest run\npnpm run lint\n~~~', 'package.json': '{}' });
  assert.equal(r.skipped.length, 1);
  assert.equal(r.findings[0].line, 3);
});
test('remote names use the GitHub home URL only', () => {
  assert.equal(parseRepo('https://github.com/a/b.git/'), 'a/b');
  for (const bad of [
    'https://example.org/a/b',
    'https://github.com/a/b/issues',
    'a/..',
    'file:///tmp/project',
    'a/b?token=foo',
  ])
    assert.throws(() => parseRepo(bad));
  for (const path of ['.env', '../package.json', 'docs/../../../etc', 'secrets.key'])
    assert.equal(wanted(path), false);
});
test('GitHub fetch pins documents to one commit and skips symlinks and secrets', async () => {
  const sha = 'b'.repeat(40),
    urls = [];
  const { files } = await github('example/test', async (url, options) => {
    urls.push(url);
    assert.equal(options.credentials, 'omit');
    if (url.includes('commits/')) return Response.json({ sha });
    if (url.includes('trees/'))
      return Response.json({
        tree: ['README.md', 'package.json', '.env', 'app.py', 'INSTALL.md'].map((path) => ({
          path,
          size: 5,
          type: 'blob',
          mode: path === 'INSTALL.md' ? '120000' : '100644',
        })),
      });
    assert.ok(url.includes('/' + sha + '/'));
    return new Response(url.endsWith('.md') ? 'npm i' : '{}');
  });
  assert.equal(urls.length, 4);
  assert.equal(files['app.py'], true);
  assert.ok(!('INSTALL.md' in files));
  assert.equal(scan(files).localChecked, 1);
});
test('rate limits give a helpful error', async () => {
  await assert.rejects(
    github('owner/name', async () => new Response('', { status: 429 })),
    /select local files/,
  );
});
test('remote sources can never trigger runtime testing', () => {
  for (const flag of ['--sandbox', '--verify-install'])
    assert.equal(invoke('--repo', 'owner/name', flag).status, 2);
});
test('badge reflects incomplete checks and report contains evidence', () => {
  const r = scan({ ...py, 'README.rst': 'External instructions.' });
  assert.match(badge(r), /unassessed/);
  assert.match(reportText(r), /Could not assess/);
});
test('new report outputs refuse to overwrite files', (t) => {
  const d = tmp(t),
    file = join(d, 'result.txt'),
    svg = join(d, 'badge.svg');
  assert.equal(invoke('examples/python', '--report', file, '--badge', svg).status, 0);
  assert.match(readFileSync(file, 'utf8'), /app.py/);
  assert.match(readFileSync(svg, 'utf8'), /^<svg/);
  assert.equal(invoke('examples/fixed', '--report', file).status, 2);
});
test('file syntax is checked without executing JavaScript', (t) => {
  const f = join(tmp(t), 'check.js');
  writeFileSync(f, 'throw Error("Never run")');
  assert.equal(invoke('--file', f).status, 0);
  writeFileSync(f, 'const = ;');
  assert.equal(invoke('--file', f).status, 1);
});
test('JSON syntax handles both good and invalid input', (t) => {
  const f = join(tmp(t), 'config.json');
  writeFileSync(f, '{"k":1}');
  assert.equal(invoke('--file', f).status, 0);
  writeFileSync(f, '{');
  assert.equal(invoke('--file', f).status, 1);
});
test('standalone source file does not expose execution options', () => {
  assert.equal(invoke('--file', 'examples/python/app.py', '--start', 'app.py').status, 2);
});
