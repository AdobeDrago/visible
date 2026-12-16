import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parse } from 'yaml';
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

test('README badge sources match the workflow filenames, generated branches and JSON field', () => {
  const badges = [...text('README.md').matchAll(/\[!\[([^\]]+)\]\(([^)]+)\)\]\(([^)]+)\)/g)]
    .map(([, name, image, link]) => ({ name, image: new URL(image), link: new URL(link) }));
  assert.deepEqual(badges.map((b) => b.name), [
    'Code Checks', 'Drago | Standards', 'DragoScore', 'Conventional Commits 1.0.0',
  ]);
  const repo = 'AdobeDrago/visible';
  const [code, standards, score, commits] = badges;
  badges.forEach(({ image }) => assert.equal(image.origin, 'https://img.shields.io'));
  assert.equal(code.image.pathname, `/github/actions/workflow/status/${repo}/main.yaml`);
  assert.equal(code.image.searchParams.get('branch'), 'main');
  assert.equal(code.image.searchParams.get('event'), 'push');
  assert.equal(standards.image.pathname, '/endpoint');
  assert.equal(standards.image.searchParams.get('label'), 'Drago | Standards');
  assert.equal(score.image.pathname, '/badge/dynamic/json');
  const raw = `https://raw.githubusercontent.com/${repo}`;
  assert.equal(standards.image.searchParams.get('url'), `${raw}/badges/standards.json`);
  assert.equal(score.image.searchParams.get('url'), `${raw}/dragoscore-results/dragoscore.json`);
  assert.equal(score.image.searchParams.get('query'), '$.badgeMessage');
  assert.equal(commits.link.href, 'https://www.conventionalcommits.org/en/v1.0.0/');
  [code, standards, score].forEach(({ link }, index) => {
    const workflow = index === 2 ? 'dragoscore.yml' : 'main.yaml';
    assert.equal(link.origin + link.pathname, `https://github.com/${repo}/actions/workflows/${workflow}`);
    assert.ok(text(`.github/workflows/${workflow}`));
  });
});

test('only main publication jobs can write, and standards stay advisory', () => {
  const checks = parse(text('.github/workflows/main.yaml'));
  const score = parse(text('.github/workflows/dragoscore.yml'));
  [checks, score].forEach((workflow) => assert.equal(workflow.permissions.contents, 'read'));
  assert.ok(checks.on.pull_request.types.includes('edited'));
  assert.deepEqual(checks.on.push['branches-ignore'], ['badges', 'dragoscore-results']);
  const soft = checks.jobs.checks.steps.find((s) => s.run?.includes('standards-score'));
  assert.equal(soft['continue-on-error'], true);
  assert.equal(checks.jobs.badge['continue-on-error'], true);
  assert.ok('workflow_dispatch' in score.on && score.on.schedule[0].cron);
  assert.deepEqual(score.on.push.branches, ['main', 'code-checks']);
  const { audit } = score.jobs;
  const checkout = audit.steps.find((step) => step.id === 'site');
  assert.match(checkout.with.ref, /github.ref == 'refs\/heads\/main' && github.sha \|\| 'main'/);
  assert.equal(audit.env.DRAGOSCORE_BRANCH, 'main');
  assert.equal(audit.strategy?.matrix, undefined);
  assert.equal(audit.steps.filter((step) => step.run?.startsWith('npm run dragoscore --')).length, 1);
  const names = audit.steps.filter((step) => step.uses?.startsWith('actions/upload-artifact'))
    .map((step) => step.with.name);
  assert.deepEqual(names, ['dragoscore', 'dragoscore-visuals']);
  assert.equal(score.jobs.publish.steps.find((step) => step.uses?.startsWith('actions/download-artifact')).with.name, 'dragoscore');
  assert.ok(audit.steps.some((step) => step.run === 'npm run test:dragoscore'));
  assert.ok(audit.steps.some((step) => step.run?.includes('dragoscore:visual')));
  assert.ok(checks.jobs.checks.steps.some((step) => (
    step.if?.includes('refs/heads/code-checks') && step.run?.includes('npm run check:pr')
  )));
  [checks.jobs.badge, score.jobs.publish].forEach((job) => {
    assert.equal(job.permissions.contents, 'write');
    assert.match(job.if, /github\.ref == 'refs\/heads\/main'/);
    assert.ok(job.steps.some((step) => step.run?.includes('bash .github/publish-badge.sh')));
  });
  assert.match(score.jobs.publish.if, /score_uploaded == 'success'/);
});
