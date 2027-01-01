#!/usr/bin/env node
import { lstatSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, basename } from 'node:path';
import { parseArgs } from 'node:util';
import { summarize } from './check.js';
import { scan, isDoc } from './project.js';
import { github } from './github.js';
import { reportText, badge, evidenceText } from './output.js';
import { sandbox } from './runtime.js';
import { spawnSync } from 'node:child_process';
import { verifyInstall } from './install.js';

import { load } from './load.js';
function syntax(path) {
  const name = basename(path);
  if (!/^[\w.-]+\.(?:js|cjs|mjs|py|json)$/i.test(name))
    throw Error('Use a .py, .js, .mjs, .cjs or .json file, or check its project folder.');
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.size > 2097152) throw Error('Choose a regular file of at most 2 MiB.');
  const text = readFileSync(path, 'utf8');
  let ok, kind;
  if (/\.json$/i.test(name)) {
    kind = 'JSON';
    try {
      JSON.parse(text);
      ok = true;
    } catch {
      ok = false;
    }
  } else {
    const py = /\.py$/i.test(name);
    kind = py ? 'Python' : 'JavaScript';
    const args = py
      ? ['-I', '-c', 'import ast,sys; ast.parse(sys.stdin.buffer.read())']
      : ['--check', path];
    const proc = spawnSync(py ? 'python3' : process.execPath, args, {
      input: text,
      timeout: 10000,
    });
    if (proc.error || proc.signal)
      throw Error('Syntax tool unavailable. Check the required runtime.');
    ok = proc.status === 0;
  }
  return {
    version: '0.4.0',
    status: ok ? 'syntax' : 'errors',
    ecosystem: kind,
    guide: name,
    documents: [name],
    findings: ok
      ? []
      : [
          {
            code: 'SYNTAX_ERROR',
            level: 'error',
            file: name,
            line: 1,
            message: 'The file did not parse. Check its syntax and language version.',
          },
        ],
    steps: [],
    skipped: [],
    checked: 0,
    detected: 0,
    localChecked: 0,
    packageChecks: 0,
    install: 'not run',
    startup: 'not run',
  };
}

function print(report, flags) {
  if (flags.json) return console.log(JSON.stringify(report, null, 2));
  if (report.source) console.log(report.source.repo + ' @ ' + report.source.sha);
  console.log(report.ecosystem + ' | ' + report.documents.join(', '));
  if (report.status === 'syntax') return console.log('Syntax checked. File was not executed.');
  for (const { level, code, file, line, message } of report.findings) {
    const label = code + ' — ' + message;
    console.log(
      flags.github
        ? '::' + level + ' file=' + file + ',line=' + line + '::' + label
        : level.toUpperCase() + '  ' + file + ':' + line + '  ' + label,
    );
  }
  const count = (level) => report.findings.filter((f) => f.level === level).length;
  const label = (n, noun) => n + ' ' + noun + (n === 1 ? '' : 's');
  if (report.evidence) console.log(evidenceText(report.evidence));
  if (report.node?.comparison) console.log(report.node.comparison);
  const status =
    report.status === 'unassessed' ? 'COULD NOT ASSESS LOCAL SETUP' : report.status.toUpperCase();
  const reasons = new Set(report.skipped.map((s) => s.reason));
  for (const reason of reasons) {
    const lines = report.skipped.filter((s) => s.reason === reason).map((s) => s.line);
    console.log(
      'Skipped ' +
        reason +
        ' (lines ' +
        lines.slice(0, 12).join(', ') +
        (lines.length > 12 ? '…' : '') +
        ')',
    );
  }
  const progress =
    report.checked +
    '/' +
    report.detected +
    ' detected commands checked (' +
    report.localChecked +
    ' local, ' +
    label(report.packageChecks, 'package name') +
    ')';
  console.log(
    [
      'FirstRun',
      status,
      progress,
      label(count('error'), 'error'),
      label(count('warning'), 'warning'),
      'install: ' + report.install,
      'startup: ' + report.startup,
    ].join(' | '),
  );
}

async function main() {
  const { values: flags, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      repo: { type: 'string' },
      file: { type: 'string' },
      report: { type: 'string' },
      badge: { type: 'string' },
      probe: { type: 'string' },
      'cache-dir': { type: 'string' },
      sandbox: { type: 'boolean' },
      start: { type: 'string' },
      'version-probe': { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
      json: { type: 'boolean' },
      github: { type: 'boolean' },
      strict: { type: 'boolean' },
      'verify-install': { type: 'boolean' },
    },
  });
  if (flags.help) {
    console.log(
      'node src/cli.js [folder | --repo OWNER/PROJECT | --file PATH]\n' +
        '  --report FILE.txt|FILE.json    --badge FILE.svg    --json | --github    --strict\n' +
        '  Trusted local projects only: --sandbox [--start SCRIPT_OR_FILE] [--version-probe]\n' +
        '  Offline smoke test: --probe import:package | import:MODULE | cli:NAME | app:SCRIPT [--cache-dir DIR]\n' +
        '  Legacy: --verify-install runs npm in a temporary directory without OS isolation.',
    );
    return;
  }
  const runtime = flags.probe || flags.sandbox || flags.start || flags['version-probe'];
  if (
    positionals.length + Number(!!flags.repo) + Number(!!flags.file) > 1 ||
    (flags.probe !== undefined &&
      (!flags.probe || flags.start !== undefined || flags['version-probe'])) ||
    (flags['cache-dir'] !== undefined && (!flags.probe || !flags['cache-dir'])) ||
    (flags.start !== undefined && !flags.start) ||
    (flags.json && flags.github) ||
    (flags['version-probe'] && !flags.start) ||
    ((runtime || flags['verify-install']) && (flags.repo || flags.file)) ||
    (runtime && flags['verify-install'])
  )
    throw Error('Invalid combination. Use --help. Execution requires a trusted local project.');
  let files,
    root,
    report,
    incomplete = false;
  if (flags.repo) {
    const remote = await github(flags.repo);
    report = scan(remote.files);
    report.source = remote.source;
  } else if (flags.file && !isDoc(basename(flags.file))) report = syntax(resolve(flags.file));
  else {
    const focus = flags.file ? basename(flags.file) : undefined;
    root = flags.file ? resolve(flags.file, '..') : resolve(positionals[0] ?? '.');
    files = load(root, focus);
    report = scan(files);
    if (flags['verify-install']) {
      if (!files['package.json']) throw Error('Use --sandbox for Python projects.');
      if (report.status === 'errors') report.install = 'skipped due to errors';
      else verifyInstall(root, files, report);
    }
    if (runtime) {
      if (report.status === 'errors' && !flags.probe) report.install = 'skipped due to errors';
      else {
        if (
          flags.probe &&
          (!['package.json', 'pyproject.toml', 'setup.py'].some((n) => Object.hasOwn(files, n)) ||
            report.findings.some((f) => f.code === 'PACKAGE_INVALID'))
        )
          throw Error('Choose a valid installable package.');
        incomplete = sandbox(
          root,
          files,
          report,
          flags.start,
          flags['version-probe'],
          flags.probe,
          flags['cache-dir'] ? resolve(flags['cache-dir']) : '',
        );
      }
    }
    summarize(report);
  }
  if (flags.report) {
    if (!/\.(?:json|txt)$/i.test(flags.report)) throw Error('Use a .txt or .json report.');
    writeFileSync(
      flags.report,
      /\.json$/i.test(flags.report) ? JSON.stringify(report, null, 2) + '\n' : reportText(report),
      { flag: 'wx' },
    );
  }
  if (flags.badge) {
    if (!/\.svg$/i.test(flags.badge)) throw Error('Use an .svg badge.');
    writeFileSync(flags.badge, badge(report), { flag: 'wx' });
  }
  print(report, flags);
  process.exitCode = incomplete
    ? 4
    : report.status === 'errors'
      ? 1
      : ['evidence', 'unassessed'].includes(report.status)
        ? 3
        : flags.strict && report.findings.length
          ? 1
          : 0;
}
try {
  await main();
} catch (e) {
  console.error('FirstRun: ' + e.message.replace(/[\r\n]/g, ' '));
  process.exitCode = 2;
}
