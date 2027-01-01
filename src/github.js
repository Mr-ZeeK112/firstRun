import { isText, wanted, selected } from './project.js';

export function parseRepo(value) {
  const m = value
    .trim()
    .match(/^(?:https:\/\/github\.com\/)?([a-z0-9][a-z0-9-]{0,38})\/([a-zA-Z0-9_.-]{1,100})\/?$/i);
  if (!m || !/[a-z0-9_-]/i.test(m[2].replace(/\.git$/i, '')))
    throw Error(
      'Paste the public repository home link, such as https://github.com/expressjs/express.',
    );
  return m[1] + '/' + m[2].replace(/\.git$/i, '');
}

async function request(url, limit, fetcher) {
  const response = await fetcher(url, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    if ([403, 429].includes(response.status))
      throw Error('GitHub limited this request. Wait and retry, or select local files.');
    if (response.status === 404)
      throw Error('Public GitHub repository or file unavailable. Check the repository home link.');
    throw Error('GitHub returned ' + response.status + '. Retry or select files.');
  }
  if (Number(response.headers.get('content-length')) > limit)
    throw Error('A GitHub response was too large. Select local files.');
  const reader = response.body.getReader(),
    decoder = new TextDecoder();
  let size = 0,
    text = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw Error('Response exceeds the file size limit.');
    }
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}
export async function github(value, fetcher = fetch) {
  const repo = parseRepo(value);
  const base = 'https://api.github.com/repos/' + repo;
  const sha = JSON.parse(await request(base + '/commits/HEAD', 6 * 1024 ** 2, fetcher)).sha;
  if (!/^[0-9a-f]{40}$/.test(sha)) throw Error('Invalid GitHub revision.');
  const tree = JSON.parse(
    await request(base + '/git/trees/' + sha + '?recursive=1', 12 * 1024 ** 2, fetcher),
  );
  if (tree.truncated || !Array.isArray(tree.tree))
    throw Error('Repository listing is incomplete. Scan a folder locally.');
  const files = Object.create(null),
    pending = [];
  let total = 0;
  const allowed = new Set(
    selected(tree.tree.filter((e) => e.type === 'blob' && e.mode !== '120000').map((e) => e.path)),
  );
  for (const entry of tree.tree) {
    if (!allowed.has(entry.path)) continue;
    if (entry.type !== 'blob' || entry.mode === '120000' || !wanted(entry.path)) continue;
    if (!isText(entry.path)) {
      files[entry.path] = true;
      continue;
    }
    total += entry.size;
    if (entry.size > 2097152 || total > 6291456 || pending.length >= 32)
      throw Error('Too many large documents. Select files locally.');
    pending.push(entry.path);
  }
  for (let i = 0; i < pending.length; i += 4) {
    await Promise.all(
      pending.slice(i, i + 4).map(async (name) => {
        files[name] = await request(
          'https://raw.githubusercontent.com/' + repo + '/' + sha + '/' + name,
          2097152,
          fetcher,
        );
      }),
    );
  }
  return { files, source: { repo, sha } };
}
