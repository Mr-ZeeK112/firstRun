// Interpret a small subset of Markdown and shell syntax. Never evaluate input.
const tool = /^(?:npm|pnpm|yarn|bun|npx|bunx|node|cd|git clone|cp|copy|Copy-Item)(?: |$)/;
const scriptName = /^[\w.:-]{1,100}$/;
const cells = (text) =>
  text
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => c.trim().replace(/^[*\x60]+|[*\x60]+$/g, ''));
const negative =
  /\b(?:avoid|never|instead of|don't|do not|no longer|deprecated|removed|previously|not)\b/i;

function* snippets(markdown) {
  const lines = markdown.split(/\r?\n/);
  let consumer = false;
  let fence,
    shell,
    table,
    comment = false;
  for (let index = 0; index < lines.length; index++) {
    const line = index + 1;
    let text = lines[index].trim().replace(/^>\s?/, '');
    if (fence) {
      if (text.startsWith(fence) && text.split(fence[0]).join('').trim() === '') fence = null;
      else if (shell) yield { text, line, format: 'block', consumer };
      continue;
    }
    if (comment) {
      if (!text.includes('-->')) continue;
      text = text.slice(text.indexOf('-->') + 3).trim();
      comment = false;
    }
    text = text.replace(/<!--.*?-->/g, '');
    if (text.includes('<!--')) {
      comment = true;
      text = text.split('<!--')[0];
    }
    const start = text.match(/^(\x60{3,}|~{3,})\s*(\S*)/);
    if (start) {
      table = null;
      fence = start[1];
      shell = /^(?:sh|shell|bash|zsh|console|terminal|shell-session|powershell|cmd|fish|)$/i.test(
        start[2],
      );
      continue;
    }
    if (/^#{1,6}\s/.test(text)) {
      consumer = false;
      yield { reset: true };
      table = null;
      continue;
    }
    if (!text.includes('|')) table = null;
    else if (/^\s*\|?\s*:?-{2,}:?\s*\|/.test(lines[index + 1] ?? '')) {
      table = cells(text).map((t) => t.toLowerCase());
      index++;
      continue;
    }
    if (table) {
      const row = cells(text);
      for (let i = 0; i < row.length; i++) {
        if (/^(?:scripts?|script name|npm script)$/.test(table[i]) && scriptName.test(row[i])) {
          yield { text: 'npm run ' + row[i], line, format: 'table' };
        } else if (tool.test(row[i])) yield { text: row[i], line, format: 'table' };
      }
      continue;
    }
    // Link labels often mention a command to explain it, without recommending it.
    text = text.replace(/\[\x60[^\x60]+\x60 command\]\([^)]*\)/gi, '');
    if (
      /^(?:if (?:a|the|your) (?:readme|guide|documentation) (?:says|shows|mentions)|(?:bad|incorrect|broken) example:)/i.test(
        text,
      )
    )
      continue;
    if (/\b(?:launching|starting|running) your (?:app|application)\b/i.test(text)) consumer = true;
    if (/\badd (?:the following|these) (?:lines|scripts?|entries) to .?package\.json/i.test(text))
      consumer = true;
    const parts = text.split('\x60');
    for (let i = 1; i + 1 < parts.length; i += 2) {
      const cmd = parts[i].trim();
      if (/^(npm init|npm run|npm run-script)$/.test(cmd)) continue;
      if (
        !negative.test(parts[i - 1].slice(-42)) &&
        !/^\s+(?:is (?:wrong|deprecated|unsupported)|no longer)/i.test(parts[i + 1])
      ) {
        yield {
          text: cmd,
          line,
          format: 'inline',
          consumer: consumer || /\bsuch as\s*$/i.test(parts[i - 1]),
        };
      }
    }
    if (parts.length > 1) continue;
    // For plain prose require an imperative cue or a standalone instruction.
    const clean = text.replace(/^(?:[-*+]|\d+[.)])\s+/, '');
    if (/^(?:npm|pnpm|yarn|bun) (?:install|i|add) (?:-|@|[\w.-]+(?:$|\s+--))/.test(clean)) {
      yield { text: clean.replace(/[.!]$/, ''), line, format: 'plain' };
      continue;
    }
    const sentenceInstall = clean.match(
      /\b(?:run|execute|use|try|type)\s+((?:npm|pnpm|yarn|bun) (?:install|i|add) (?:--global |-g )?(?!to\b|and\b|in\b|for\b|first\b|then\b|before\b|from\b)(?:@[\w.-]+\/)?[\w.-]+(?:@[\w.^~-]+)?)/i,
    );
    if (sentenceInstall && !negative.test(clean.slice(0, sentenceInstall.index + 1))) {
      yield { text: sentenceInstall[1].replace(/\.$/, ''), line, format: 'plain' };
      continue;
    }
    const prose = clean.match(
      /(?:^|\b(?:run|execute|use|try|type)\s+)((?:npm|pnpm|yarn|bun)\s+(?:(?:run|run-script)\s+[\w.:-]+|start|test|ci|install|i|dev|build))(?=\s|[,!.]|$)/i,
    );
    if (prose && !negative.test(clean.slice(0, prose.index + 1))) {
      const cmd = prose[1].replace(/[.:]+$/, '');
      if (prose.index === 0 && tool.test(clean) && !/[.!]$/.test(clean)) {
        yield { text: clean, line, format: 'plain' };
      } else yield { text: cmd, line, format: 'plain' };
    }
  }
}

export function* commands(markdown) {
  let scope = '',
    clone = '';
  for (const item of snippets(markdown)) {
    if (item.reset) {
      scope = '';
      clone = '';
      continue;
    }
    const statement = item.text
      .replace(/^\$\s+/, '')
      .replace(/\s+#.*$/, '')
      .replace(/^SET\s+\w+=[^&]*&\s*/i, '')
      .replace(/^\$env:\w+\s*=\s*[^;]+;\s*/i, '')
      .replace(/^(?:\w+=\S+\s+)+/, '');
    if (!statement || statement.startsWith('#')) continue;
    for (const part of statement.split('&&')) {
      const cmd = part.trim().replace(/\s+/g, ' ');
      if (!tool.test(cmd)) continue;
      const step = { line: item.line, format: item.format };
      if (item.consumer) {
        yield { ...step, skip: 'consumer application example' };
        continue;
      }
      if (cmd.startsWith('git clone ')) {
        const args = cmd
          .slice(10)
          .replace(/(?:^| )--depth(?:=| )\d+(?= |$)/g, '')
          .trim()
          .split(' ');
        clone =
          args[1] ??
          args[0]
            .replace(/\/$/, '')
            .split('/')
            .pop()
            .replace(/\.git$/, '');
        scope = '';
        continue;
      }
      if (cmd.startsWith('cd ')) {
        const dir = cmd.slice(3).replace(/^\.\//, '').replace(/\/$/, '');
        if (dir !== '.') scope = dir === clone ? '' : 'other directory';
        clone = '';
        continue;
      }
      if (/^(?:(?:npm|pnpm|yarn|bun) (?:init|create) \S|(?:npx|bunx) create-)/.test(cmd)) {
        scope = 'generated project';
      }
      if (scope) {
        yield { ...step, skip: scope };
        continue;
      }
      if (
        /['"\x60|;<>\\$&]/.test(cmd) ||
        / --(?:prefix|workspace|if-present|cwd|filter)| -[wC]\b/.test(cmd)
      ) {
        yield { ...step, skip: 'placeholder, optional or complex command' };
        continue;
      }
      const copy = cmd.match(
        /^(?:cp|copy|Copy-Item) (?:\.\/)?(\.env\.(?:example|sample|template)) (?:\.\/)?\.env$/i,
      );
      if (copy) {
        yield { ...step, kind: 'template', template: copy[1].toLowerCase() };
        continue;
      }
      const [manager, verb, ...args] = cmd.split(' ');
      if (!['npm', 'yarn', 'pnpm', 'bun'].includes(manager)) {
        yield { ...step, skip: 'external tool or runtime' };
        continue;
      }
      step.manager = manager;
      if ((!verb && manager === 'yarn') || ['install', 'i', 'ci', 'add'].includes(verb)) {
        const names = args.filter((s) => !s.startsWith('-'));
        if (
          names.length === 1 &&
          verb !== 'ci' &&
          names[0].match(/^(@[\w.-]+\/)?[\w.-]+(@[\w.^~-]+)?$/)
        ) {
          yield { ...step, kind: 'package', name: names[0].replace(/(.)@[^/]+$/, '$1') };
        } else if (
          names.length ||
          verb === 'add' ||
          (verb === 'ci' && manager !== 'npm') ||
          args.some(
            (a) =>
              ![
                '--frozen-lockfile',
                '--immutable',
                '--ignore-scripts',
                '--no-audit',
                '--no-fund',
                '--silent',
              ].includes(a),
          )
        ) {
          yield { ...step, skip: 'unsupported install arguments' };
        } else
          yield {
            ...step,
            kind: 'install',
            method: verb === 'ci' ? 'ci' : 'install',
            frozen: args.includes('--frozen-lockfile') || args.includes('--immutable'),
            plain: args.length === 0,
          };
        continue;
      }
      let script;
      if (['run', 'run-script'].includes(verb)) script = args[0];
      else if (manager === 'npm') {
        if (['start', 'stop', 'test', 't'].includes(verb)) script = verb === 't' ? 'test' : verb;
      } else if (
        ![
          'help',
          'info',
          'config',
          'list',
          'cache',
          'pack',
          'link',
          'init',
          'create',
          'dlx',
          'exec',
          'set',
          'workspace',
          'remove',
          'upgrade',
          'publish',
          'version',
          'global',
          'x',
          'add',
          'why',
        ].includes(verb)
      )
        script = verb;
      if (script && scriptName.test(script) && !script.startsWith('-'))
        yield { ...step, kind: 'script', script, shorthand: manager !== 'npm' && verb === script };
      else yield { ...step, skip: 'other package manager operation' };
    }
  }
}
