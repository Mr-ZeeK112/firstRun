import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
export function sandbox(
  root,
  files,
  report,
  entry = '',
  versionProbe = false,
  probe = '',
  cache = '',
) {
  const node = Object.hasOwn(files, 'package.json');
  let mode;
  if (probe) {
    const parsed = probe.match(/^(import|cli|app):([a-zA-Z0-9_][a-zA-Z0-9_.-]{0,100})$/);
    if (!parsed)
      throw Error(
        'Use --probe import:package for Node, import:module for Python, cli:name or app:script.',
      );
    [, mode, entry] = parsed;
    if (mode === 'app' && !node) throw Error('Use a Python module name or console command.');
    if (mode === 'import' && node && entry !== 'package')
      throw Error('Use import:package to load the declared Node package.');
    if (mode === 'import' && !node && !/^[a-zA-Z_]\w*(?:\.\w+)*$/.test(entry))
      throw Error('Choose a Python module.');
  }
  if (!probe && entry && (!/^[\w][\w.-]{0,100}$/.test(entry) || (!node && !entry.endsWith('.py'))))
    throw Error(
      'Choose a root .py file for Python or a root script filename / npm script name for Node.js.',
    );
  const python = (!probe && entry.endsWith('.py')) || !node;
  if (
    (!probe || mode === 'app') &&
    !python &&
    entry &&
    !/\.(?:mjs|cjs|js)$/.test(entry) &&
    !Object.hasOwn(JSON.parse(files['package.json']).scripts ?? {}, entry)
  )
    throw Error('Unknown startup script. Choose a script in package.json.');
  const child = spawnSync(
    'python3',
    [
      '-I',
      fileURLToPath(new URL('./sandbox.py', import.meta.url)),
      root,
      python ? 'python' : 'node',
      entry,
      process.execPath,
      ...(probe ? ['probe', mode, cache, ''] : [versionProbe ? 'version' : 'normal']),
    ],
    { encoding: 'utf8', timeout: 105000, cwd: fileURLToPath(new URL('../', import.meta.url)) },
  );
  if (child.status !== 0)
    throw Error(
      'The sandbox requires Linux, Python 3.10+, Bubblewrap and libseccomp. No fallback execution.',
    );
  Object.assign(report, JSON.parse(child.stdout));
  let message;
  if (report.install === 'unavailable')
    message =
      'Isolation unavailable. Check Linux user namespaces, Bubblewrap, libseccomp, Python and input size.';
  else if (report.install !== 'passed')
    message =
      'Offline installation did not complete. Check dependency availability and build tools before diagnosing the project.';
  else if (report.startup === 'unconfirmed')
    message = 'The app exited without a readiness check. Its service was not confirmed.';
  else if (entry && report.startup !== 'passed')
    message =
      'Startup did not exit successfully within 12 seconds. Long-running servers and sockets are outside this offline test.';
  if (message)
    report.findings.push({
      level: 'warning',
      file: report.guide,
      line: 1,
      code: 'RUNTIME_INCOMPLETE',
      message,
    });
  return !!message;
}
