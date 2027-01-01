import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { scan, wanted, selected } from '../src/project.js';
import { reportText, badge } from '../src/output.js';
const js = {
  'README.md': 'See the manual.',
  'package.json': '{"name":"hello","scripts":{"test":"node test.js"}}',
};
const py = { 'README.rst': 'No instructions', 'pyproject.toml': '[project]\nname = "demo"' };
const ci = '.github/workflows/ci.yml';
test('workflow evidence retains the line and never turns into a guide pass', () => {
  const r = scan({ ...js, [ci]: 'steps:\n  - run: npm test' });
  assert.equal(r.status, 'evidence');
  assert.equal(r.evidence.line, 2);
  assert.equal(r.localChecked, 0);
  assert.equal(r.install, 'not run');
  assert.match(reportText(r), /Workflow check only/);
  assert.match(badge(r), /files only/);
});
test('missing workflow targets and directory changes cannot establish a match', () => {
  for (const cmd of [
    'run: npm run missing',
    'run: npm ci',
    'run: |\n  cd elsewhere\n  npm test',
    'working-directory: docs\nrun: npm test',
  ])
    assert.equal(scan({ ...js, [ci]: cmd }).status, 'unassessed');
});
test('no evidence still means unassessed', () => assert.equal(scan(js).status, 'unassessed'));
test('a named startup file must exist', () => {
  const pkg = { ...js, 'package.json': '{"scripts":{"start":"node index.js"}}' };
  assert.equal(scan(pkg).status, 'unassessed');
  assert.equal(scan({ ...pkg, 'index.js': true }).evidence.target, 'index.js');
});
test('tox and Python runner commands have separate file evidence', () => {
  const r = scan({
    ...py,
    'docs/dev/contributing.rst': '   $ python -m demo\n   $ tox -e dev',
    'src/demo/__main__.py': true,
    'tox.ini': true,
  });
  assert.deepEqual(
    r.steps.map((s) => s.target),
    ['src/demo/__main__.py', 'tox.ini'],
  );
});
test('a plain reference to pytest does not count as a command', () => {
  const r = scan({ ...py, 'README.rst': '  * support for `pytest`', 'pytest.ini': true });
  assert.equal(r.localChecked, 0);
});
test('nested missing requirements stay visible', () => {
  const r = scan({ ...py, 'docs/dev/install.md': 'pip install -r requirements/dev.txt' });
  assert.equal(r.findings[0].code, 'REQUIREMENTS_MISSING');
  assert.equal(
    scan({
      ...py,
      'README.rst': 'pip install -r requirements/dev.txt',
      'requirements/dev.txt': true,
    }).status,
    'checked',
  );
});
test('pipenv installing a named package is a name check', () => {
  const r = scan({ ...py, 'README.rst': 'pipenv install demo' });
  assert.equal(r.packageChecks, 1);
  assert.equal(r.status, 'unassessed');
});
test('workspace matches suggest a directory without certifying the root script', () => {
  const r = scan({
    ...js,
    'README.md': 'npm run lint',
    'pkgs/core/package.json': '{"scripts":{"lint":"x"}}',
  });
  assert.equal(r.findings[0].code, 'WORKSPACE_REVIEW');
  assert.match(r.findings[0].message, /pkgs\/core/);
});
test('a generated consumer script is separate from a checkout', () => {
  const r = scan({
    ...js,
    'README.md': 'Add the following lines to `package.json`:\n~~~sh\nnpm start\n~~~',
  });
  assert.equal(r.localChecked, 0);
  assert.equal(r.skipped.length, 1);
});
test('file lists are bounded and reject unknown secrets', () => {
  const many = Array.from({ length: 40 }, (_, i) => '.github/workflows/' + i + '.yml');
  assert.equal(selected(many).length, 6);
  for (const key of [
    '.env',
    '../setup.md',
    'docs/../../setup.md',
    'scripts/.env',
    'src/demo/key.pem',
  ])
    assert.equal(wanted(key), false);
});
test('remote sources cannot request offline execution', () => {
  for (const args of [
    ['--repo', 'a/b', '--probe', 'cli:name'],
    ['--file', 'test.js', '--probe', 'app:start'],
    ['--cache-dir', '.'],
    ['--probe', 'cli:../a'],
    ['--start', 'dev', '--probe', 'cli:test'],
  ])
    assert.equal(
      spawnSync(process.execPath, ['src/cli.js', ...args], { cwd: new URL('../', import.meta.url) })
        .status,
      2,
    );
});
test('all archived records align with pinned commits and actual stage exits', () => {
  const read = (name) =>
    JSON.parse(readFileSync(new URL('../benchmark/' + name + '.json', import.meta.url)));
  const runs = read('runtime'),
    data = read('results'),
    prior = read('baseline');
  assert.equal(runs.length, 100);
  assert.equal(new Set(runs.map((r) => r.repo)).size, 100);
  assert.equal(runs.filter((r) => r.previouslyUnassessed).length, 55);
  for (const [i, row] of runs.entries()) {
    assert.equal(row.sha, prior[i].sha);
    assert.equal(row.sha, data[i].sha);
    assert.equal(row.repo, data[i].repo);
    assert.equal(row.previouslyUnassessed, prior[i].localChecked === 0);
    if (row.install === 'passed') {
      assert.equal(row.stages.at(-2).exit, 0);
      assert.equal(
        row.startup === 'passed' || row.startup === 'unconfirmed',
        row.stages.at(-1).exit === 0,
      );
    }
    if (row.mode === 'app') assert.notEqual(row.startup, 'passed');
    assert.ok(Object.values(data[i].controls).every(Boolean));
  }
});
