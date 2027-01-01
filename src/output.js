export function evidenceText(e) {
  return (
    (e.source === 'workflow' ? 'Workflow' : 'Configuration') +
    ' check only. ' +
    e.file +
    (e.line ? ' line ' + e.line : '') +
    (e.command ? ' (' + e.command + ')' : '') +
    ' matched ' +
    e.target +
    '. No local guide step was verified.'
  );
}
export function statusText(r) {
  return (
    {
      checked: 'Detected steps matched',
      partial: 'Partial check',
      warnings: 'Review warnings',
      errors: 'Review errors',
      evidence: 'Project files checked only',
      unassessed: 'Could not assess local setup',
      syntax: 'Syntax checked',
    }[r.status] ?? 'Review report'
  );
}
export function reportText(r) {
  return (
    [
      'FirstRun 0.4.0 — ' + statusText(r),
      r.source?.repo
        ? 'https://github.com/' +
          r.source.repo +
          '/tree/' +
          r.source.sha +
          (r.source.edited ? ' (edited copy)' : '')
        : 'Local files',
      'Project type: ' + r.ecosystem,
      'Documents: ' + (r.documents.join(', ') || 'none'),
      'Detected commands checked: ' +
        r.checked +
        '/' +
        r.detected +
        ' (' +
        r.localChecked +
        ' local, ' +
        r.packageChecks +
        ' package names)',
      ...(r.evidence ? [evidenceText(r.evidence)] : []),
      'Install: ' + r.install,
      'Startup: ' + r.startup,
      'File checks alone do not prove the application runs.',
      ...r.findings.map(
        (f) => f.level.toUpperCase() + '  ' + f.file + ' line ' + f.line + '  ' + f.message,
      ),
      ...r.steps.map(
        (s) =>
          'CHECKED  ' +
          s.file +
          ' line ' +
          s.line +
          '  ' +
          (s.script || s.target || s.template || s.kind),
      ),
      ...r.skipped.map((s) => 'SKIPPED  ' + s.file + ' line ' + s.line + '  ' + s.reason),
    ].join('\n') + '\n'
  );
}
export function badge(r) {
  const [title, color] = {
    checked: ['steps matched', '#057853'],
    partial: ['partial', '#996008'],
    warnings: ['warnings', '#996008'],
    errors: ['errors', '#b03129'],
    evidence: ['files only', '#996008'],
    unassessed: ['unassessed', '#566479'],
    syntax: ['syntax checked', '#057853'],
  }[r.status] ?? ['unknown', '#566479'];
  const label = r.status === 'syntax' ? 'FirstRun file' : 'FirstRun docs';
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="222" height="26" role="img" aria-label="' +
    label +
    ': ' +
    title +
    '"><title>' +
    label +
    ' — ' +
    title +
    ' (snapshot)</title><rect width="222" height="26" rx="5" fill="#192539"/><path fill="' +
    color +
    '" d="M103 0H217Q222 0 222 5V21Q222 26 217 26H103Z"/><g fill="white" text-anchor="middle" font-family="Verdana,sans-serif" font-size="12"><text x="51" y="17">' +
    label +
    '</text><text x="162" y="17">' +
    title +
    '</text></g></svg>'
  );
}
