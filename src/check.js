import { commands } from './markdown.js';

export const inputs = [
  'README.md',
  'package.json',
  'package-lock.json',
  'npm-shrinkwrap.json',
  '.env.example',
  '.env.sample',
  '.env.template',
  'server.js',
  'pnpm-lock.yaml',
  'yarn.lock',
  'bun.lock',
  'bun.lockb',
];
export function isGuide(name) {
  return /^readme(?:\.md|\.markdown)?$/i.test(name);
}
export function guideName(names) {
  const rank = (name) =>
    name === 'README.md' ? 0 : /\.md$/i.test(name) ? 1 : /\.markdown$/i.test(name) ? 2 : 3;
  return names.filter(isGuide).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))[0];
}

function nodeGuidance(readme) {
  const lines = readme.split(/\r?\n/);
  let policy = false,
    fence;
  for (let i = 0; i < lines.length; i++) {
    const s = lines[i].trim();
    if (fence) {
      if (s.startsWith(fence)) fence = null;
      continue;
    }
    const marker = s.match(/^(\x60{3,}|~{3,})/);
    if (marker) {
      fence = marker[1];
      continue;
    }
    if (!/\bnode\b/i.test(s)) continue;
    const text = s.replace(/\[([^\]]{1,120})\]\([^)]{0,600}\)/g, '$1').replace(/[*_\x60]/g, '');
    const m = text.match(
      /\bnode(?:\.js|js)?\b\s*(?:version\b\s*)?(?:LTS\b\s*)?[:=v~^<>\s-]*(\d{1,3}(?:\.\d+){0,2})\b/i,
    );
    if (m) return { type: 'number', value: m[1], line: i + 1 };
    if (/\bnode(?:\.js|js)?\b.{0,45}\bLTS\b|\bLTS\b.{0,28}\bnode(?:\.js|js)?\b/i.test(text))
      policy = { type: 'policy', line: i + 1 };
  }
  return policy || { type: 'missing' };
}

function suggestion(name, scripts, manager) {
  const choices = Object.keys(scripts).filter(
    (k) =>
      /^[a-zA-Z0-9][\w.:-]{0,79}$/.test(k) && typeof scripts[k] === 'string' && scripts[k].trim(),
  );
  const preferred = { start: 'dev', dev: 'start', build: 'compile', serve: 'start' }[name];
  const match =
    choices.find((k) => k.toLowerCase() === name.toLowerCase()) ??
    choices.find((k) => k === preferred);
  if (match)
    return (
      'For ' +
      (match === 'dev' ? 'development' : 'this project') +
      ', try ' +
      manager +
      ' run ' +
      match +
      '.'
    );
  return choices.length
    ? 'Choose a listed script, such as ' +
        choices
          .slice(0, 4)
          .map((k) => manager + ' run ' + k)
          .join(', ') +
        '.'
    : 'Define the script or correct the guide.';
}

export function summarize(report) {
  const failed = report.findings.some((f) => f.level === 'error');
  report.status = failed
    ? 'errors'
    : !report.localChecked
      ? report.evidence
        ? 'evidence'
        : 'unassessed'
      : report.skipped.length
        ? 'partial'
        : report.findings.length
          ? 'warnings'
          : 'checked';
  report.detected = report.checked + report.skipped.length;
  report.coverage = report.detected ? Math.round((report.checked * 100) / report.detected) : null;
  return report;
}

export function check(files) {
  const guide = guideName(Object.keys(files)) ?? 'README.md';
  const findings = [];
  const report = {
    guide,
    findings,
    checked: 0,
    localChecked: 0,
    packageChecks: 0,
    steps: [],
    skipped: [],
    installs: [],
  };
  const has = (name) => Object.hasOwn(files, name);
  const add = (level, code, line, message, file = guide) =>
    findings.push({ level, code, line, message, file });
  if (!has(guide)) add('error', 'README_MISSING', 1, 'Add a README.md with instructions.');
  if (!has('package.json'))
    add(
      'error',
      'PACKAGE_MISSING',
      1,
      'Select the directory containing package.json.',
      'package.json',
    );
  if (findings.length) return summarize(report);
  let pkg;
  try {
    pkg = JSON.parse(files['package.json']);
    if (!pkg || typeof pkg !== 'object' || Array.isArray(pkg)) throw new Error();
  } catch {
    add('error', 'PACKAGE_INVALID', 1, 'Expected a valid JSON object.', 'package.json');
    return summarize(report);
  }
  const scripts = pkg.scripts ?? {};
  const available = (name) =>
    Object.hasOwn(scripts, name) && typeof scripts[name] === 'string' && scripts[name].trim();
  const locks = {
    npm: ['package-lock.json', 'npm-shrinkwrap.json'],
    pnpm: ['pnpm-lock.yaml'],
    yarn: ['yarn.lock'],
    bun: ['bun.lock', 'bun.lockb'],
  };
  const declared =
    typeof pkg.packageManager === 'string'
      ? pkg.packageManager.match(/^(npm|pnpm|yarn|bun)@/)?.[1]
      : null;
  const skip = (step, reason) =>
    report.skipped.push({ line: step.line, format: step.format, reason });
  for (const step of commands(files[guide])) {
    const { line, format, kind, manager, script, template } = step;
    if (step.skip) {
      skip(step, step.skip);
      continue;
    }
    if (kind === 'script' && step.shorthand && !available(script)) {
      skip(step, 'possible executable or package manager command');
      continue;
    }
    if (kind === 'package') {
      if (step.name !== pkg.name) {
        skip(step, 'different package or external dependency');
        continue;
      }
      report.packageChecks++;
    } else report.localChecked++;
    report.checked++;
    report.steps.push({ line, format, kind, manager, script, template });
    if (kind === 'script') {
      if (available(script) || (manager === 'npm' && script === 'start' && has('server.js')))
        continue;
      add(
        'error',
        'SCRIPT_MISSING',
        line,
        'No "' + script + '" script in package.json. ' + suggestion(script, scripts, manager),
      );
    }
    if (kind === 'template' && !has(template)) {
      const alt = inputs.find((x) => x.startsWith('.env.') && has(x));
      add(
        'error',
        'TEMPLATE_MISSING',
        line,
        'Missing ' +
          template +
          '. ' +
          (alt
            ? 'Check whether you meant ' + alt + '.'
            : 'Add a template with placeholder values.'),
      );
    }
    if (kind === 'install') {
      const { method } = step;
      if (manager === 'npm' && step.plain && !report.installs.includes(method))
        report.installs.push(method);
      if ((method === 'ci' || step.frozen) && !locks[manager].some(has)) {
        add(
          'error',
          'LOCK_MISSING',
          line,
          'Commit ' +
            locks[manager][0] +
            ' or document ' +
            manager +
            ' install without the lock requirement.',
        );
      }
      if (
        declared &&
        declared !== manager &&
        !findings.some((f) => f.code === 'MANAGER_MISMATCH')
      ) {
        add(
          'warning',
          'MANAGER_MISMATCH',
          line,
          'The project specifies ' +
            declared +
            '. Check whether the guide should use ' +
            declared +
            ' install.',
        );
      }
    }
  }
  if (report.skipped.some((s) => s.reason === 'other directory'))
    add(
      'warning',
      'DIRECTORY_CHANGED',
      report.skipped.find((s) => s.reason === 'other directory').line,
      'Skipped commands after a directory change. Check that folder separately.',
    );
  if (!report.localChecked)
    add(
      'warning',
      'NO_STEPS',
      1,
      report.packageChecks
        ? 'Only the package name matched. Could not assess local setup. Include commands for a fresh checkout.'
        : 'Could not assess local setup. Add local commands or review the linked instructions manually.',
    );
  const engine = pkg.engines?.node;
  report.node = engine ? nodeGuidance(files[guide]) : { type: 'not required' };
  if (typeof engine === 'string' && report.node.type === 'missing') {
    const range = /^[0-9xXv.<>|^~* =-]{1,72}$/.test(engine) ? ' (' + engine + ')' : '';
    add(
      'warning',
      'NODE_UNDOCUMENTED',
      1,
      'Add the Node.js requirement from package.json' + range + ' to the guide.',
    );
  }
  // Compare simple lower bounds only. Do not conflate a release checkout with this branch.
  const lower = typeof engine === 'string' && engine.match(/^>=\s*(\d+)(?:\.\d+){0,2}$/);
  if (
    lower &&
    report.node.type === 'number' &&
    Number(report.node.value.split('.')[0]) < Number(lower[1])
  ) {
    const switches = report.steps.some(
      (s) => s.kind === 'script' && /\bgit (?:checkout|switch)\s/.test(scripts[s.script] ?? ''),
    );
    if (switches)
      report.node.comparison = 'Skipped because a documented script changes the checkout.';
    else
      add(
        'warning',
        'NODE_VERSION_REVIEW',
        report.node.line,
        'Check the documented Node.js version. This checkout requires ' + engine + '.',
      );
  }
  return summarize(report);
}
