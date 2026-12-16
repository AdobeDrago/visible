import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  mkdir, mkdtemp, readFile, rm, writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { PNG } from 'pngjs';
import { routes } from './site.mjs';
import { sizes } from './browser.mjs';
import { compareScreenshots } from './visual.mjs';

function solid(width, height, color) {
  const png = new PNG({ width, height });
  png.data.fill(Buffer.from([...color, 255]));
  return PNG.sync.write(png);
}

test('visual diff counts changed pixels and all extra rows on either site', () => {
  const black = solid(20, 20, [0, 0, 0]);
  const white = solid(20, 20, [255, 255, 255]);
  const taller = solid(20, 25, [0, 0, 0]);
  assert.equal(compareScreenshots(black, black).changedPixels, 0);
  assert.equal(compareScreenshots(black, white).changedPercent, 100);
  [compareScreenshots(black, taller), compareScreenshots(taller, black)].forEach((result) => {
    assert.equal(result.changedPixels, 100);
    assert.equal(result.totalPixels, 500);
    assert.equal(result.changedPercent, 20);
    const diff = PNG.sync.read(result.image);
    assert.equal(diff.height, 25);
    assert.deepEqual([...diff.data.subarray(-4)], [255, 0, 128, 255]);
  });
  assert.throws(() => compareScreenshots(black, solid(19, 20, [0, 0, 0])), /same capture width/);
});

test('the archive links both screenshots and a pixel diff without changing the audit', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dragoscore-visual-'));
  try {
    const source = join(dir, 'audit.json');
    const audit = {
      branch: 'code-checks',
      preview: 'https://code-checks--visible--adobedrago.aem.page',
      commit: 'abc123',
      score: 75,
    };
    const file = 'm__home-desktop.png';
    await writeFile(source, JSON.stringify(audit));
    await mkdir(join(dir, 'live'));
    await mkdir(join(dir, 'preview'));
    await writeFile(join(dir, 'live', file), solid(20, 20, [0, 0, 0]));
    await writeFile(join(dir, 'preview', file), solid(20, 20, [255, 255, 255]));
    execFileSync('node', ['tools/lint/dragoscore/visual.mjs', source, dir], {
      env: { ...process.env, GITHUB_STEP_SUMMARY: join(dir, 'summary.md') },
    });
    const report = JSON.parse(await readFile(join(dir, 'comparisons.json'), 'utf8'));
    const { comparisons } = report;
    assert.equal(report.branch, audit.branch);
    assert.equal(report.preview, audit.preview);
    assert.equal(report.commit, audit.commit);
    comparisons.forEach((pair) => assert.equal(pair.previewUrl, audit.preview + pair.route));
    assert.equal(comparisons.find((pair) => pair.file === file).changedPercent, 100);
    assert.deepEqual(JSON.parse(await readFile(source, 'utf8')), audit);
    const html = await readFile(join(dir, 'index.html'), 'utf8');
    assert.ok(html.includes('Audited code-checks commit'));
    assert.ok(html.includes(`href="${audit.preview}/m/home"`));
    const summary = await readFile(join(dir, 'summary.md'), 'utf8');
    assert.ok(summary.includes('code-checks@abc123'));
    assert.ok(summary.includes(`[EDS preview](${audit.preview}/m/home)`));
    ['live', 'preview', 'diff'].forEach((name) => assert.ok(html.includes(`href="${name}/${file}"`)));
    assert.equal(PNG.sync.read(await readFile(join(dir, 'diff', file))).width, 20);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('missing screenshots produce a report and a successful visual step', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dragoscore-visual-'));
  try {
    const source = join(dir, 'audit.json');
    const reason = 'Live reference returned 403';
    await writeFile(source, JSON.stringify({ unavailable: { '/m/home': { mobile: reason } } }));
    const output = execFileSync('node', ['tools/lint/dragoscore/visual.mjs', source, dir], {
      encoding: 'utf8',
      env: { ...process.env, GITHUB_STEP_SUMMARY: join(dir, 'summary.md') },
    });
    const total = routes.length * Object.keys(sizes).length;
    assert.ok(output.includes(`0/${total} screenshot pairs compared`));
    const { branch, comparisons } = JSON.parse(await readFile(join(dir, 'comparisons.json'), 'utf8'));
    assert.equal(branch, 'main');
    assert.equal(comparisons.length, total);
    assert.ok(comparisons.every((pair) => pair.unavailable));
    const mobileHome = comparisons.find((pair) => pair.route === '/m/home' && pair.viewport === 'mobile');
    assert.equal(mobileHome.reason, reason);
    assert.equal(mobileHome.liveUrl, 'https://www.visible.com/m/home');
    assert.equal(mobileHome.previewUrl, 'https://main--visible--adobedrago.aem.page/m/home');
    const summary = await readFile(join(dir, 'summary.md'), 'utf8');
    assert.ok(summary.includes(`[Production](${mobileHome.liveUrl}) · [EDS preview](${mobileHome.previewUrl})`));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('replay rejects a preview URL that disagrees with the audited branch', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dragoscore-visual-'));
  try {
    const source = join(dir, 'audit.json');
    await writeFile(source, JSON.stringify({
      branch: 'code-checks', preview: 'https://main--visible--adobedrago.aem.page',
    }));
    assert.throws(() => execFileSync('node', ['tools/lint/dragoscore/visual.mjs', source, dir], {
      stdio: 'pipe',
    }), /preview does not match its branch/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
