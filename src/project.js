import {
  workflowPath,
  workspacePath,
  configPath,
  fileMarker,
  findModule,
  toolConfig,
  workspaceHint,
  fallback,
} from './evidence.js';
import { check, inputs, guideName, summarize } from './check.js';

export const isDoc = (name) =>
  (!/^(?:docs?|\.github)\/(?:tutorial|examples?|deprecated)\//i.test(name) &&
    /^(?:docs?|\.github)\/(?:[\w-]+\/){1,2}(?:[0-9]+\.-)?(?:contribut(?:ing|or)(?:[-_]guide)?|developer[-_]guide|getting[-_]started|install(?:ing|ation)?|development|quickstart|setup)\.(?:md|rst|txt)$/i.test(
      name,
    )) ||
  /^(?:(?:docs?|\.github)\/)?(?:readme|contributing|install|installation|development|getting[-_]started|quickstart|setup|index|usage|building)(?:\.(?:markdown|md|rst|txt))?$/i.test(
    name,
  );
export const isText = (name) =>
  isDoc(name) ||
  workflowPath(name) ||
  workspacePath(name) ||
  ['package.json', 'pyproject.toml', 'setup.cfg'].includes(name);
export const wanted = (name) =>
  isText(name) ||
  inputs.includes(name) ||
  configPath(name) ||
  fileMarker(name) ||
  /^[.\w-]+\.(py|txt)$/.test(name) ||
  ['Pipfile', 'poetry.lock', 'uv.lock'].includes(name);
export function selected(names) {
  const sorted = names.filter(wanted).sort();
  const standard = sorted.filter((n) => !workflowPath(n) && !workspacePath(n));
  const workflows = sorted
    .filter(workflowPath)
    .sort(
      (a, b) =>
        Number(!/(?:ci|test|checks?|build)\.ya?ml$/.test(a)) -
        Number(!/(?:ci|test|checks?|build)\.ya?ml$/.test(b)),
    );
  return [...standard, ...sorted.filter(workspacePath).slice(0, 6), ...workflows.slice(0, 6)];
}
export function guides(files) {
  const names = Object.keys(files)
    .filter((n) => isDoc(n) && typeof files[n] === 'string')
    .sort();
  const main =
    guideName(names) ??
    names.find((n) => /^readme/i.test(n)) ??
    names.find((n) => /readme/i.test(n)) ??
    names[0];
  return main ? [main, ...names.filter((n) => n !== main)] : [];
}

function pyMetadata(files) {
  const metadata = {};
  for (const key of ['pyproject.toml', 'setup.cfg']) {
    let section = '';
    for (const raw of (files[key] ?? '').split(/\r?\n/)) {
      const text = raw.trim();
      if (text.startsWith('[')) section = text;
      if (!['[project]', '[tool.poetry]', '[metadata]', '[options]'].includes(section)) continue;
      const pair = text.match(
        /^(name|requires-python|python_requires)\s*=\s*["']?([A-Za-z0-9_.<>=~,* !-]{1,90})/,
      );
      if (pair) metadata[pair[1] === 'name' ? 'name' : 'requires'] ??= pair[2].trim();
    }
  }
  return metadata;
}
const normalizePackage = (s) => s.toLowerCase().replace(/[-_.]+/g, '-');

function pyScan(files, doc, report) {
  const append = (line, kind, format, target) => {
    report.steps.push({ line, file: doc, kind, format, target });
    if (kind === 'package') report.packageChecks++;
    else report.localChecked++;
  };
  const issue = (line, code, message, level = 'error') =>
    report.findings.push({ file: doc, line, code, message, level });
  let fence = '',
    shell = true,
    external = false,
    clone = '';
  for (const [index, raw] of files[doc].split(/\r?\n/).entries()) {
    const line = index + 1,
      text = raw.trim();
    const delim = text.match(/^(\x60{3,}|~{3,})\s*(\S*)/);
    if (!fence && /\.rst$/i.test(doc) && /^(?:~{3,}|={3,}|-{3,})$/.test(text)) {
      external = false;
      continue;
    }
    if (delim) {
      if (!fence) {
        fence = delim[1];
        shell = /^(bash|zsh|sh|shell|console|terminal|powershell|cmd|shell-session|)$/i.test(
          delim[2],
        );
      } else if (text.startsWith(fence)) fence = '';
      continue;
    }
    if (fence && !shell) continue;
    if (!fence && /^#/.test(text)) {
      external = false;
      continue;
    }
    if (!fence && /from the .?(?:docs?|examples?)\b.{0,4}directory/i.test(text)) external = true;
    if (!fence && /from the project root/i.test(text)) external = false;
    if (!fence && /\b(avoid|do not|never|deprecated)\b/i.test(text)) continue;
    const parts =
      !fence && text.includes('\x60')
        ? [...text.matchAll(/\x60{1,2}([^\x60]+)\x60{1,2}/g)].map((m) => m[1])
        : !fence && text.includes('|')
          ? text.split('|')
          : [text];
    for (let cmd of parts.flatMap((p) => p.split('&&'))) {
      cmd = cmd
        .trim()
        .replace(/^\([\w.-]+\)\s+/, '')
        .replace(/^(?:[$>]\s+|(?:run|use|execute) |[-*] )/i, '')
        .replace(/\s+#.*$/, '')
        .trim()
        .replace(/\s+/g, ' ');
      if (cmd.startsWith('git clone ')) {
        clone = cmd
          .split('/')
          .pop()
          .replace(/\.git$/, '');
        external = false;
        continue;
      }
      if (/^cd /.test(cmd)) {
        const dir = cmd.slice(3).replace(/\/$/, '');
        const checkout = dir.match(/^path\/to\/([\w.-]+)\/checkout$/)?.[1];
        external =
          ![clone, report.python.name, '.', '..'].includes(dir) &&
          !(checkout && checkout === report.python.name);
        continue;
      }
      const localHelper = cmd.match(
        /^(?:\.\/)?(scripts\/(?:install|test|setup|build|check)(?:\.sh|\.py)?)$/,
      );
      if (!external && localHelper && files[localHelper[1]]) {
        append(line, 'local helper', fence ? 'block' : 'plain', localHelper[1]);
        continue;
      }
      if (
        !/^(?:py|python(?:3(?:\.\d+)?)?|pip3?|uv|poetry|pipenv|pytest|tox|nox|pdm)(?: |$)/.test(cmd)
      )
        continue;
      const format = fence ? 'block' : text.includes('\x60') ? 'inline' : 'plain';
      const skip = (reason) => report.skipped.push({ line, file: doc, format, reason });
      const named = cmd.match(/^(?:(?:uv|poetry|pdm) add|pipenv install) [\x22\x27]?([\w.-]+)/);
      if (
        named &&
        report.python.name &&
        normalizePackage(named[1]) === normalizePackage(report.python.name)
      ) {
        append(line, 'package', format, report.python.name);
        continue;
      }
      if (named && cmd.startsWith('pipenv install ')) {
        skip('unconfirmed Pipenv package name');
        continue;
      }
      if (external && !/pip3? install [A-Za-z]/.test(cmd)) {
        skip('another directory');
        continue;
      }
      const mod = cmd.match(/^(?:python3?|py) -m ([a-zA-Z_]\w*)(?: |$)/)?.[1];
      const entry = mod && !/^pip3?$/.test(mod) && findModule(files, mod, true);
      if (entry) {
        append(line, 'module entry', format, entry);
        continue;
      }
      const tool = cmd.match(
        /^(?:(?:python3? -m|uv run|poetry run) )?(tox|pytest|nox)(?: (?:-|r(?:un)?\b|tests?\b)|$)/,
      )?.[1];
      const cfg = tool && toolConfig(files, tool);
      if (
        cfg &&
        (fence ||
          /^(?:\$ |>)|^(?:tox|nox|pytest)$/.test(text) ||
          cmd.includes(' ') ||
          /^Run /i.test(text))
      ) {
        append(line, 'tool settings only', format, cfg);
        continue;
      }
      if (/^(?:uv|poetry) build(?: |$)/.test(cmd) && files['pyproject.toml']) {
        append(line, 'build configuration', format, 'pyproject.toml');
        continue;
      }
      const installer = cmd.match(
        /^(?:(?:(?:py|python(?:3(?:\.\d+)?)?) -m |uv )?pip3? install|uv pip install) (.+)$/,
      );
      if (installer) {
        const args = installer[1].split(' ');
        let req = false;
        for (let i = 0; i < args.length; i++) {
          let name;
          if (['-r', '--requirement'].includes(args[i])) name = args[++i];
          else if (/^-r.+|^--requirement=/.test(args[i]))
            name = args[i].replace(/^(?:-r|--requirement=)/, '');
          else continue;
          req = true;
          name = (name ?? '').replace(/^\.\//, '');
          if (!/^(?:requirements\/[\w.-]+\.(?:txt|in)|[\w.-]+\.txt)$/.test(name)) {
            skip('requirements path outside supported root files');
            continue;
          }
          append(line, 'requirements', format, name);
          if (!Object.hasOwn(files, name))
            issue(
              line,
              'REQUIREMENTS_MISSING',
              'Supply ' + name + ' or correct the requirements filename.',
            );
        }
        if (req) continue;
        const target =
          (
            args.find((x) => /^\.(?:\[.*\])?$/.test(x)) ?? args.find((x) => !x.startsWith('-'))
          )?.replace(/["']/g, '') ?? '';
        if (/^\.(?:\[.*\])?$/.test(target)) {
          append(line, 'project metadata', format);
          if (!('pyproject.toml' in files || 'setup.py' in files))
            issue(
              line,
              'PYTHON_BUILD_MISSING',
              'Installing this folder needs pyproject.toml or setup.py.',
            );
        } else if (
          report.python.name &&
          normalizePackage(target.split(/[\[<>=!~]/)[0]) === normalizePackage(report.python.name)
        ) {
          append(line, 'package', format, report.python.name);
        } else skip('external package or unconfirmed package name');
        continue;
      }
      if (/^(?:uv sync|poetry install|pdm install|pipenv (?:install|sync))(?: |$)/.test(cmd)) {
        const file = cmd.startsWith('pipenv ') ? 'Pipfile' : 'pyproject.toml';
        append(line, 'project metadata', format, file);
        if (!(file in files))
          issue(line, 'PYTHON_CONFIG_MISSING', 'Check the command or supply ' + file + '.');
        continue;
      }
      const script = cmd.match(/^(?:py|python(?:3(?:\.\d+)?)?) (?:\.\/)?([\w.-]+\.py)(?: |$)/);
      if (script) {
        const path = script[1];
        if (Object.hasOwn(files, path)) append(line, 'Python file', format, path);
        else {
          skip('Python file absent or created by the tutorial');
          if (
            /^(?:app|main|manage|run|server)\.py$/.test(path) &&
            !/\byour app\b/i.test(text) &&
            !report.findings.some((f) => f.code === 'PYTHON_FILE_REVIEW' && f.file === doc)
          )
            issue(
              line,
              'PYTHON_FILE_REVIEW',
              'Check whether ' +
                path +
                ' must be created first. It was absent from the selected files.',
              'warning',
            );
        }
        continue;
      }
      skip('Python tool, environment or module outside static checks');
    }
  }
}

export function scan(files) {
  const docs = guides(files);
  const node = Object.hasOwn(files, 'package.json');
  const python =
    ['pyproject.toml', 'setup.py', 'setup.cfg', 'requirements.txt', 'Pipfile'].some((k) =>
      Object.hasOwn(files, k),
    ) ||
    (!node && Object.keys(files).some((k) => k.endsWith('.py')));
  const guide = docs[0] ?? 'README.md';
  const report = {
    version: '0.4.0',
    guide,
    documents: docs,
    ecosystem:
      node && python ? 'Node.js + Python' : python ? 'Python' : node ? 'Node.js' : 'Unknown',
    steps: [],
    skipped: [],
    findings: [],
    installs: [],
    checked: 0,
    localChecked: 0,
    packageChecks: 0,
    install: 'not run',
    startup: 'not run',
  };
  const warn = (code, message, level = 'warning') =>
    report.findings.push({ level, code, file: guide, line: 1, message });
  if (!docs.length)
    warn('README_MISSING', 'Include a README or a setup guide with the project.', 'error');
  if (!node && !python)
    warn(
      'PACKAGE_MISSING',
      'Include package.json, pyproject.toml, requirements.txt or another supported project file.',
      'error',
    );
  if (!docs.length || (!node && !python)) return summarize(report);
  if (python) report.python = pyMetadata(files);
  const nodeWarnings = [];
  for (const doc of docs) {
    if (node) {
      const one = check({ ...files, 'README.md': files[doc] });
      for (const f of one.findings) {
        if (f.code === 'PACKAGE_INVALID') {
          report.findings = [f];
          return summarize(report);
        }
        if (f.code === 'NO_STEPS') continue;
        f.file = doc;
        workspaceHint(files, f);
        if (f.code === 'NODE_UNDOCUMENTED') {
          nodeWarnings.push(f);
          continue;
        }
        report.findings.push(f);
      }
      if (!report.node || report.node.type === 'missing') report.node = one.node;
      for (const s of one.steps) report.steps.push({ ...s, file: doc });
      for (const s of one.skipped) report.skipped.push({ ...s, file: doc });
      report.localChecked += one.localChecked;
      report.packageChecks += one.packageChecks;
      for (const method of one.installs)
        if (!report.installs.includes(method)) report.installs.push(method);
    }
    if (python) pyScan(files, doc, report);
  }
  report.checked = report.steps.length;
  if (!report.localChecked) report.evidence = fallback(files, report);
  if (!report.localChecked)
    warn(
      'NO_STEPS',
      report.evidence
        ? 'No local guide step matched. See the separate ' +
            report.evidence.source +
            ' check. Add setup instructions to the guide.'
        : 'Could not assess local setup. Include the development guide, or check the external instructions manually.',
    );
  if (nodeWarnings.length === docs.length) report.findings.push(nodeWarnings[0]);
  return summarize(report);
}
