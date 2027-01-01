import { readdirSync, lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { wanted, isText, isDoc, selected } from './project.js';
export function load(root, focus) {
  const files = Object.create(null);
  let total = 0;
  const dirs = [''];
  const names = [];
  for (const dir of dirs) {
    const folder = join(root, dir);
    if (!lstatSync(folder, { throwIfNoEntry: false })?.isDirectory()) continue;
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const name = (dir ? dir + '/' : '') + entry.name;
      if (
        entry.isDirectory() &&
        /^[a-zA-Z0-9_.-]+$/.test(entry.name) &&
        ((/^(?:docs?|\.github|scripts|requirements|src|packages|pkgs|apps|[a-zA-Z]\w*)$/.test(
          name,
        ) &&
          !['node_modules', 'venv', '__pycache__'].includes(name)) ||
          /^(?:docs?\/[\w-]+(?:\/[\w-]+)?|\.github\/workflows|(?:src|packages|pkgs|apps)\/[\w-]+)$/.test(
            name,
          ))
      ) {
        if (dirs.length < 1200) dirs.push(name);
        continue;
      }
      if (entry.isDirectory() || !wanted(name) || (focus && isDoc(name) && name !== focus))
        continue;
      if (!entry.isFile()) throw Error('Expected a regular file for ' + name);
      names.push(name);
    }
  }
  for (const name of selected(names)) {
    const path = join(root, name);
    if (isText(name)) {
      const size = lstatSync(path).size;
      total += size;
      if (size > 2097152 || total > 6291456)
        throw Error('Documents exceed the 2 MiB file / 6 MiB total limits.');
      files[name] = readFileSync(path, 'utf8').replace(/^\uFEFF/, '');
    } else files[name] = true;
  }
  return files;
}
