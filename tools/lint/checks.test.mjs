import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { previewHost, previewIssues, titleIssues } from './pr-checks.mjs';
import projectIssues from './project-checks.mjs';

const text = (file) => readFileSync(file, 'utf8');
function check(path, data) {
  return projectIssues([path], () => (data === null ? null : Buffer.from(data)));
}

test('the runtime is pinned, even if missing, and only development dependencies are allowed', () => {
  const runtime = 'scripts/aem.js';
  assert.deepEqual(check(runtime, readFileSync(runtime)), []);
  [null, 'changed'].forEach((data) => assert.match(check(runtime, data)[0], /vendored/));
  assert.deepEqual(check('package.json', text('package.json')), []);
  ['dependencies', 'optionalDependencies', 'peerDependencies'].forEach((field) => {
    const manifest = JSON.stringify({ [field]: { library: '1' } });
    assert.match(check('package.json', manifest)[0], /devDependencies only/);
  });
  assert.match(check('package.json', '{')[0], /invalid JSON/);
  assert.match(check('package.json', null)[0], /missing/);
});

test('hygiene covers generated files, merge markers, examples and binary files', () => {
  ['.env', 'nested/.env.local', 'node_modules/lib/bin', 'dir/.DS_Store', 'coverage/output',
    'dragoscore.json', 'dragoscore-visuals/preview/home.png'].forEach((file) => {
    assert.match(check(file, 'x')[0], /local or generated/);
    assert.deepEqual(check(file, null), []);
  });
  ['.env.example', 'example/.env.sample'].forEach((file) => assert.deepEqual(check(file, ''), []));
  ['<<<<<<< HEAD', '=======', '>>>>>>> branch', '||||||| base'].forEach((line) => {
    assert.match(check('README.md', `a\n${line}\nb`)[0], /merge conflict/);
  });
  assert.deepEqual(check('image.png', '\0\n<<<<<<< HEAD'), []);
  assert.match(check('styles/site.css', '.site {}\r\n')[0], /Unix/);
});

test('PR preview requires the actual HTTPS branch origin', () => {
  const branch = 'feature/Fix_tabs';
  const host = 'feature-fix-tabs--visible--adobedrago.aem.page';
  assert.equal(previewHost(branch), host);
  assert.deepEqual(previewIssues(`[Review](https://${host}/m/home?foo=bar)`, branch), []);
  [
    '', `http://${host}/`, `https://${host}.example.org/`, `https://${host}@example.org/`,
    `https://${host}:1234/`, `https://${host.replace('page', 'live')}/`,
    'https://main--visible--adobedrago.aem.page/m/home',
  ].forEach((link) => assert.equal(previewIssues(link, branch).length, 1));
});

test('PR titles must pass Commitlint both before and after adding the squash suffix', async () => {
  const title = 'fix: '.padEnd(65, 'a');
  assert.deepEqual(await titleIssues(title, 123), []);
  assert.match((await titleIssues(title, 1234)).join(), /72 characters/);
  assert.deepEqual(await titleIssues('feat(plans)!: update billing periods', 1), []);
  await Promise.all(['Bad', 'Merge pull request #2', 'fix: Capital', 'fix: 9UPPER', 'fix: ',
    'fix: period.', 'fix: valid\nother'].map(async (bad) => {
    assert.ok((await titleIssues(bad, 1)).length > 0, bad);
  }));
});
