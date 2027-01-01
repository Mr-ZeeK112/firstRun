import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { scan } from '../src/project.js';
import assert from 'node:assert/strict';
const projects = JSON.parse(readFileSync(new URL('projects.json', import.meta.url)));
const results = [];
for (const entry of projects) {
  const files = JSON.parse(
    readFileSync(join(process.argv[2], entry.repo.replace('/', '--') + '.json')),
  );
  const original = scan(files);
  const python = !files['package.json'];
  const cmd = python
    ? 'python -m pip install -r firstrun-missing-81357.txt'
    : 'npm run firstrun-missing-81357';
  const code = python ? 'REQUIREMENTS_MISSING' : 'SCRIPT_MISSING';
  const controls = {};
  for (const [label, text] of Object.entries({
    block: '~~~bash\n' + cmd + '\n~~~',
    inline: 'Run `' + cmd + '` to start.',
    table: '| Command | Purpose |\n| --- | --- |\n| `' + cmd + '` | Check |',
  })) {
    const copy = {
      ...files,
      [original.guide]: files[original.guide] + '\n\n## Local installation\n\n' + text + '\n',
    };
    controls[label] = scan(copy).findings.some(
      (f) => f.code === code && f.message.includes('firstrun-missing-81357'),
    );
  }
  results.push({ ...entry, original, controls });
  console.log(
    entry.repo,
    original.ecosystem,
    original.documents.length,
    original.localChecked,
    original.status,
    original.findings.map((f) => f.code + ':' + f.line).join(','),
    Object.values(controls).every(Boolean) ? '' : 'MISSED',
  );
}
assert.equal(new Set(results.map((r) => r.sha)).size, 100);
writeFileSync(process.argv[3] ?? 'benchmark/results.json', JSON.stringify(results, null, 2) + '\n');
