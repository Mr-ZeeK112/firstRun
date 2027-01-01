import { readFileSync, writeFileSync } from 'node:fs';
const read = (name) => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const samples = {};
for (const kind of ['broken', 'fixed', 'python']) {
  const names = kind === 'python' ? ['README.md'] : ['README.md', 'package.json'];
  samples[kind] = Object.fromEntries(
    names.map((name) => [name, read('examples/' + kind + '/' + name)]),
  );
}
Object.assign(samples.fixed, { '.env.example': true, 'package-lock.json': true });
Object.assign(samples.python, { 'app.py': true, 'requirements.txt': true });
const runtime = JSON.parse(read('benchmark/runtime.json'));
const saved = JSON.parse(read('benchmark/results.json')).map(({ repo, sha, original: r }) => [
  repo,
  sha,
  r.documents.length,
  r.localChecked,
  r.packageChecks,
  r.skipped.length,
  r.status,
  r.findings.map((f) => f.code),
  r.evidence ? r.evidence : null,
  runtime.find((t) => t.sha === sha && t.repo === repo),
]);
const source = ['markdown', 'evidence', 'check', 'project', 'github', 'output']
  .map((name) =>
    read('src/' + name + '.js')
      .replace(/^import [^;]+;\s*$/gm, '')
      .replace(/^export /gm, ''),
  )
  .join('\n');
const data = JSON.stringify(samples).replaceAll('<', '\\u003c');
writeFileSync(
  new URL('../docs/index.html', import.meta.url),
  read('tools/demo.html').replace(
    '/* bundle */',
    () =>
      source +
      '\nconst samples=' +
      data +
      ';\nconst saved=' +
      JSON.stringify(saved).replaceAll('<', '\\u003c') +
      ';',
  ),
);
