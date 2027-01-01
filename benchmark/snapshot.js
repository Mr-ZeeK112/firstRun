import { load } from '../src/load.js';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
const projects = JSON.parse(readFileSync(new URL('projects.json', import.meta.url)));
const [, , trees, destination] = process.argv;
mkdirSync(destination, { recursive: true });
for (const [i, { repo }] of projects.entries()) {
  const data = load(join(trees, String(i)));
  writeFileSync(join(destination, repo.replace('/', '--') + '.json'), JSON.stringify(data));
}
