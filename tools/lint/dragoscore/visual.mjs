/* global document, window -- screenshot preparation runs in Chromium. */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import {
  live, previewFor, routes, routeUrl,
} from './site.mjs';
import { sizes } from './browser.mjs';

const threshold = 0.1;

export function compareScreenshots(before, after) {
  const a = PNG.sync.read(before);
  const b = PNG.sync.read(after);
  if (a.width !== b.width) throw Error('Live and preview must have the same capture width');
  const { width } = a;
  const height = Math.max(a.height, b.height);
  const overlap = Math.min(a.height, b.height);
  const bytes = width * overlap * 4;
  const diff = new PNG({ width, height });
  const highlight = [255, 0, 128];
  const differences = pixelmatch(
    a.data.subarray(0, bytes),
    b.data.subarray(0, bytes),
    diff.data.subarray(0, bytes),
    width,
    overlap,
    { threshold, diffColor: highlight },
  );
  // Rows present on only one site count in full, including white space.
  diff.data.fill(Buffer.from([...highlight, 255]), bytes);
  const totalPixels = width * height;
  const changedPixels = differences + (height - overlap) * width;
  return {
    image: PNG.sync.write(diff),
    width,
    liveHeight: a.height,
    previewHeight: b.height,
    changedPixels,
    totalPixels,
    changedPercent: Number(((100 * changedPixels) / totalPixels).toFixed(2)),
  };
}

const filename = (route, viewport) => `${route.slice(1).replaceAll('/', '__') || 'home'}-${viewport}.png`;

export async function saveCapture(page, base, route, size, output) {
  const side = base === live ? 'live' : 'preview';
  const viewport = size === sizes.desktop ? 'desktop' : 'mobile';
  const path = join(output, side, filename(route, viewport));
  try {
    const height = await page.evaluate(() => {
      const root = document.documentElement;
      if (root.scrollHeight > 30000 || root.scrollHeight * window.innerWidth > 24000000) {
        throw Error('Page exceeds the full-page image size limit');
      }
      document.querySelectorAll('video').forEach((video) => video.pause());
      return root.scrollHeight;
    });
    await page.screenshot({
      path,
      fullPage: true,
      clip: {
        x: 0, y: 0, width: size.width, height,
      },
      animations: 'disabled',
      caret: 'hide',
      timeout: 30000,
    });
  } catch (error) {
    process.stderr.write(`Could not capture ${routeUrl(base, route)} (${viewport}): ${error.message}\n`);
    await writeFile(`${path}.error.txt`, error.message);
  }
}

const method = 'Full-page screenshots are aligned at the top. Pink marks changed pixels, including rows present on only one site. Pixelmatch uses a 0.1 threshold and ignores anti-aliasing differences.';

async function writeReports(output, audit, comparisons) {
  const { branch, preview, commit } = audit;
  await writeFile(join(output, 'comparisons.json'), `${JSON.stringify({
    branch,
    commit,
    workflowRun: audit.workflowRun,
    reference: live,
    preview,
    viewports: sizes,
    threshold,
    comparisons,
  }, null, 2)}\n`);
  const rows = comparisons.map((c) => {
    const links = c.unavailable ? '<td colspan="3">See audit.json or the capture error in the archive</td>'
      : `<td><a href="live/${c.file}">Production</a></td><td><a href="preview/${c.file}">EDS preview</a></td><td><a href="diff/${c.file}">Diff</a></td>`;
    const percent = c.unavailable ? 'Unavailable' : `${c.changedPercent.toFixed(2)}%`;
    return `<tr><td>${c.route}<br><a href="${c.liveUrl}">Production</a> · <a href="${c.previewUrl}">EDS preview</a></td><td>${c.viewport}</td><td>${percent}</td>${links}</tr>`;
  });
  await writeFile(join(output, 'index.html'), `<!doctype html><html lang="en"><meta charset="utf-8">
<title>Visible visual comparisons</title><meta name="viewport" content="width=device-width, initial-scale=1">
<style>body{font:1rem system-ui;margin:2rem auto;padding:0 1rem;max-width:72rem}table{border-collapse:collapse}th,td{padding:.5rem;text-align:left;border-bottom:1px solid #ccc}</style>
<h1>Visible visual comparisons</h1><p>Audited ${branch} commit <code>${commit || 'unknown'}</code>.</p><p>${method}</p>
<table><thead><tr><th>Route</th><th>Viewport</th><th>Changed</th><th colspan="3">Screenshots</th></tr></thead>
<tbody>${rows.join('\n')}</tbody></table></html>\n`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const lines = [
      '## Visual comparison', '',
      `Audited \`${branch}@${commit || 'unknown'}\`.`, '',
      `${comparisons.filter((c) => !c.unavailable).length}/${comparisons.length} comparisons completed across ${routes.length} route${routes.length === 1 ? '' : 's'}. Desktop uses 1440 × 900 and mobile uses 390 × 844.`,
      method, 'These measurements are reported separately from the badge score.', '',
      '| Route | Pages | Desktop pixels changed | Mobile pixels changed |', '| --- | --- | ---: | ---: |',
      ...routes.map((route) => {
        const pairs = comparisons.filter((c) => c.route === route);
        const values = pairs.map((c) => (c.unavailable ? 'Unavailable' : `${c.changedPercent.toFixed(2)}%`));
        const links = `[Production](${pairs[0].liveUrl}) · [EDS preview](${pairs[0].previewUrl})`;
        return `| ${route} | ${links} | ${values[0]} | ${values[1]} |`;
      }),
      '',
    ];
    await writeFile(process.env.GITHUB_STEP_SUMMARY, lines.join('\n'), { flag: 'a' });
  }
}

async function main() {
  const [source, output] = process.argv.slice(2);
  if (!source || !output) throw Error('Usage: node visual.mjs <audit.json> <capture directory>');
  const audit = JSON.parse(await readFile(source, 'utf8'));
  // Replaying a downloaded archive must link to the deployment that supplied the captures.
  // Older manifests predate branch audits and always measured main.
  const { branch = 'main' } = audit;
  const preview = previewFor(branch);
  if (audit.preview !== undefined && audit.preview !== preview) {
    throw Error('The audit preview does not match its branch');
  }
  if (audit.commit !== undefined && !/^[a-f\d]{1,64}$/i.test(audit.commit)) {
    throw Error('Invalid audit commit');
  }
  await mkdir(join(output, 'diff'), { recursive: true });
  const comparisons = [];
  const pairs = routes.flatMap((route) => Object.keys(sizes)
    .map((viewport) => ({ route, viewport })));
  // Decode and compare one full-page image pair at a time.
  /* eslint-disable no-await-in-loop */
  for (let i = 0; i < pairs.length; i += 1) {
    const { route, viewport } = pairs[i];
    const file = filename(route, viewport);
    const pair = {
      route, viewport, file, liveUrl: routeUrl(live, route), previewUrl: routeUrl(preview, route),
    };
    let images;
    try {
      images = await Promise.all([
        readFile(join(output, 'live', file)), readFile(join(output, 'preview', file)),
      ]);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      comparisons.push({
        ...pair,
        unavailable: true,
        reason: audit.unavailable?.[route]?.[viewport] || audit.failures?.[route] || 'Screenshot unavailable',
      });
      continue; // eslint-disable-line no-continue
    }
    const { image, ...metrics } = compareScreenshots(...images);
    await writeFile(join(output, 'diff', file), image);
    comparisons.push({ ...pair, ...metrics });
  }
  /* eslint-enable no-await-in-loop */
  await writeReports(output, { ...audit, branch, preview }, comparisons);
  process.stdout.write(`${comparisons.filter((c) => !c.unavailable).length}/${pairs.length} screenshot pairs compared.\n`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => { process.stderr.write(`${error.stack}\n`); process.exitCode = 1; });
}
