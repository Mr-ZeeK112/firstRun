import { mkdtempSync, copyFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

// This opt-in probe is for trusted npm projects. A temp directory is not a sandbox.
export function verifyInstall(root, files, report) {
  function fail(code, message) {
    report.install = 'failed';
    report.findings.push({ level: 'error', file: report.guide, line: 1, code, message });
  }
  if (report.installs.length !== 1)
    return fail(
      'INSTALL_UNCLEAR',
      'Document one install method, npm ci or npm install, without extra flags.',
    );
  if (JSON.parse(files['package.json']).workspaces)
    return fail(
      'WORKSPACES_UNSUPPORTED',
      'The install check supports single-package projects only.',
    );
  if (process.platform === 'win32')
    throw new Error('Use WSL for --verify-install. Static checks support Windows.');
  const method = report.installs[0];
  const temp = mkdtempSync(join(tmpdir(), 'firstrun-'));
  try {
    for (const name of ['package.json', 'package-lock.json', 'npm-shrinkwrap.json']) {
      if (Object.hasOwn(files, name)) copyFileSync(join(root, name), join(temp, name));
    }
    // No project .npmrc, inherited tokens, application source, or README shell strings.
    const proc = spawnSync(
      'npm',
      [
        method,
        '--ignore-scripts',
        '--no-audit',
        '--no-fund',
        '--include=dev',
        '--fetch-retries=0',
        '--fetch-timeout=30000',
      ],
      {
        cwd: temp,
        env: {
          PATH: process.env.PATH,
          HOME: temp,
          npm_config_cache: join(temp, '.cache'),
          npm_config_userconfig: join(temp, '.npmrc-user'),
          npm_config_globalconfig: '/dev/null',
          CI: 'true',
          GIT_TERMINAL_PROMPT: '0',
        },
        timeout: 120000,
        stdio: 'ignore',
      },
    );
    if (proc.error?.code === 'ENOENT') throw new Error('Install npm to use --verify-install.');
    if (proc.error?.code === 'ETIMEDOUT')
      return fail('INSTALL_TIMEOUT', 'npm timed out after 120 seconds.');
    if (proc.error || proc.status !== 0)
      return fail(
        'INSTALL_FAILED',
        'Clean npm ' +
          method +
          ' failed. Check the lockfile, registry access and dependencies. Retry in a disposable checkout with --ignore-scripts for details.',
      );
    report.install = 'npm ' + method + ' passed (scripts disabled)';
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}
