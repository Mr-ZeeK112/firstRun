import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Small DOM stub for event wiring in the generated file. No browser dependency.
class Element {
  children = [];
  attrs = {};
  append(child) {
    this.children.push(child);
  }
  replaceChildren() {
    this.children = [];
  }
  setAttribute(name, value) {
    this.attrs[name] = value;
  }
  click() {
    this.onclick?.();
  }
}
function demo() {
  const html = readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8');
  const ui = {};
  for (const match of html.matchAll(/ id="(\w+)"[^>]*>([^<]*)/g)) {
    ui[match[1]] = Object.assign(new Element(), { textContent: match[2] });
  }
  const document = { getElementById: (id) => ui[id], createElement: () => new Element() };
  const script = html.split('<script>')[1].split('</script>')[0];
  vm.runInNewContext(script, { document, Blob, URL, setTimeout: (fn) => fn() }, { timeout: 1500 });
  return ui;
}
test('example selection, editing and toggling the lockfile update the report', () => {
  const ui = demo();
  assert.equal(ui.findings.children.length, 4);
  ui.fixed.click();
  assert.equal(ui.stats.children[1].textContent, '0 errors');
  const box = ui.flags.children[0].children[0];
  box.checked = false;
  box.onchange();
  assert.equal(ui.stats.children[1].textContent, '1 error');
  ui.path.value = 'package.json';
  ui.path.onchange();
  assert.equal(JSON.parse(ui.edit.value).name, 'sample-app');
  ui.edit.value = '{';
  ui.edit.oninput();
  assert.equal(ui.findings.children[0].children[0].children[0].textContent, 'Invalid package.json');
  ui.export.click();
});
test('file selection reads only the manifest and README', async () => {
  const ui = demo();
  const files = [
    { name: 'README.md', text: async () => '~~~sh\nnpm start\n~~~' },
    { name: 'package.json', text: async () => '{}' },
    { name: 'server.js' },
    { name: '.env' },
  ];
  await ui.picker.onchange({ target: { files } });
  assert.equal(ui.stats.children[1].textContent, '0 errors');
  assert.equal(ui.stats.children[0].textContent, '1 checked');
});
test('mixed-case guide and package-only instructions give an honest result', async () => {
  const ui = demo();
  await ui.picker.onchange({
    target: {
      files: [
        { name: 'Readme.md', text: async () => 'Run `npm install app`.' },
        { name: 'package.json', text: async () => '{"name":"app"}' },
      ],
    },
  });
  assert.equal(ui.path.value, 'Readme.md');
  assert.equal(ui.scope.children[0].children[0].textContent, 'Could not assess local setup');
});
test('offline self-test and previously unassessed filter', () => {
  const ui = demo();
  ui.selftest.click();
  assert.match(ui.testresult.textContent, /3 of 3 passed/);
  ui.previous.checked = true;
  ui.previous.onchange();
  assert.equal(ui.repos.children.length, 55);
  assert.match(ui.counts.textContent, /of 55/);
});
