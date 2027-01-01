// Fallback evidence is separate from instructions found in a guide.
export const workflowPath = (name) => /^\.github\/workflows\/[\w.-]+\.ya?ml$/.test(name);
export const workspacePath = (name) => /^(?:packages|apps|pkgs)\/[\w-]+\/package\.json$/.test(name);
export const configPath = (name) =>
  ['tox.ini', 'tox.toml', 'pytest.ini', 'noxfile.py', 'Makefile'].includes(name);
export const fileMarker = (name) =>
  /^(?:(?:src\/)?[a-zA-Z_]\w*\/__(?:main|init)__\.py|src\/[\w-]+\.py|[\w.-]+\.(?:js|mjs|cjs)|scripts\/[\w-]+(?:\.sh|\.py)?|requirements\/[\w.-]+\.(?:txt|in))$/.test(
    name,
  );

export function findModule(files, name, executable = false) {
  if (!/^[a-zA-Z_]\w*$/.test(name)) return;
  const marker = executable ? '__main__' : '__init__';
  for (const base of ['', 'src/']) {
    for (const file of [base + name + '.py', base + name + '/' + marker + '.py'])
      if (Object.hasOwn(files, file)) return file;
  }
}
export function toolConfig(files, tool) {
  if (tool === 'tox')
    return (
      ['tox.ini', 'tox.toml'].find((k) => Object.hasOwn(files, k)) ??
      (/^\[tool\.tox[.\]]/m.test(files['pyproject.toml']) ? 'pyproject.toml' : null)
    );
  if (tool === 'pytest')
    return (
      ['pytest.ini'].find((k) => Object.hasOwn(files, k)) ??
      (/^\[tool\.pytest[.\]]/m.test(files['pyproject.toml']) ? 'pyproject.toml' : null)
    );
  if (tool === 'nox' && files['noxfile.py']) return 'noxfile.py';
}
export function workspaceHint(files, finding) {
  if (finding.code !== 'SCRIPT_MISSING') return;
  const script = finding.message.match(/^No "([\w.:-]+)"/)?.[1];
  if (!script) return;
  const matches = [];
  for (const key of Object.keys(files).filter(workspacePath).sort()) {
    try {
      const scripts = JSON.parse(files[key])?.scripts;
      if (
        scripts &&
        Object.hasOwn(scripts, script) &&
        typeof scripts[script] === 'string' &&
        scripts[script].trim()
      )
        matches.push(key.slice(0, -13));
    } catch {
      /* An unreadable workspace cannot resolve a missing script. */
    }
  }
  if (matches.length) {
    finding.level = 'warning';
    finding.code = 'WORKSPACE_REVIEW';
    finding.message =
      'The root has no "' +
      script +
      '" script. Found it in ' +
      matches.slice(0, 4).join(', ') +
      '. Specify the intended folder in the guide.';
  }
}
function* workflowCommands(text) {
  // Only direct shell lines. Ignore workflows changing the checkout or directory.
  if (/working-directory\s*:/.test(text)) return;
  let block = -1,
    changed = false;
  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    const indent = raw.length - raw.trimStart().length;
    let cmd = raw.trim();
    if (indent <= block) block = -1;
    if (block < 0) {
      const m = cmd.match(/^(?:-\s*)?run:\s*(.+)$/);
      if (!m) continue;
      cmd = m[1];
      changed = false;
      if (/^[|>][-+]?/.test(cmd)) {
        block = indent;
        continue;
      }
    }
    if (/\b(?:cd|pushd)\s/.test(cmd)) changed = true;
    if (changed || /[;&|$\\<>]/.test(cmd)) continue;
    yield [index + 1, cmd.replace(/^(["'])(.*)\1$/, '$2').trim()];
  }
}
export function fallback(files, report) {
  const pkg = files['package.json'] ? JSON.parse(files['package.json']) : null;
  const workflows = Object.keys(files).filter(workflowPath).sort();
  const results = [];
  for (const file of workflows) {
    for (const [line, cmd] of workflowCommands(files[file])) {
      let target;
      if (pkg) {
        const script = cmd.match(/^(?:npm|pnpm|yarn|bun) (?:run )?([\w.:-]+)$/)?.[1];
        if (script && typeof pkg.scripts?.[script] === 'string' && pkg.scripts[script].trim())
          target = 'package.json';
        if (/^npm ci(?: --[\w-]+)*$/.test(cmd))
          target = ['package-lock.json', 'npm-shrinkwrap.json'].find((k) => files[k]);
        if (/^(?:npm|pnpm|bun|yarn) (?:i|install)(?: --ignore-scripts)?$/.test(cmd))
          target = 'package.json';
      }
      if (report.python) {
        if (/^(?:uv (?:sync|build)|poetry install)(?: |$)/.test(cmd) && files['pyproject.toml'])
          target = / --(?:frozen|locked)\b/.test(cmd)
            ? files['uv.lock']
              ? 'uv.lock'
              : null
            : 'pyproject.toml';
        if (/^(?:python3? -m |uv )?pip install (?:-e )?\.(?: |$)/.test(cmd))
          target = ['pyproject.toml', 'setup.py'].find((k) => files[k]);
        const tool = cmd.match(/^(?:uv run |python3? -m )?(pytest|tox|nox)(?: |$)/)?.[1];
        if (tool) target = toolConfig(files, tool);
        if (/^scripts\/[\w-]+$/.test(cmd) && files[cmd]) target = cmd;
      }
      if (target)
        results.push({ source: 'workflow', file, line, command: cmd.slice(0, 140), target });
    }
  }
  if (results.length)
    return results.sort(
      (a, b) =>
        Number(a.target === 'package.json' && a.command.endsWith('install')) -
        Number(b.target === 'package.json' && b.command.endsWith('install')),
    )[0];
  const start = pkg?.scripts?.start;
  const file = typeof start === 'string' && start.match(/^node (?:\.\/)?([\w.-]+\.[cm]?js)$/)?.[1];
  if (file && files[file])
    return { source: 'configuration', file: 'package.json', command: start, target: file };
  if (report.python) {
    const name = report.python.name?.replaceAll('-', '_').toLowerCase();
    const mod = name && findModule(files, name);
    if (mod)
      return {
        source: 'configuration',
        file: files['pyproject.toml'] ? 'pyproject.toml' : 'setup.cfg',
        target: mod,
      };
    const tool = ['tox', 'nox', 'pytest'].find((k) => toolConfig(files, k));
    const config = ['setup.py', 'pyproject.toml'].find((k) => files[k]);
    if (tool && config)
      return { source: 'configuration', file: config, target: toolConfig(files, tool) };
  }
}
