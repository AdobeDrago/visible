import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { inspectRoute, sizes } from './browser.mjs';
import {
  branch, live, preview, routes,
} from './site.mjs';
import { inspectLibraries } from './library.mjs';
import { comparePage, scoreAudit } from './score.mjs';
import renderSummary from './summary.mjs';
import { saveCapture } from './visual.mjs';

function compact({ text, headings, ...observations }) {
  return observations;
}

export default function buildReport(root, observations, qualityPassed, provenance, libraries = {}) {
  if (observations.length !== routes.length || observations.some((p, i) => p.route !== routes[i])) {
    throw Error(`Expected one preview audit per route in the manifest (${routes.join(', ')})`);
  }
  const complete = observations.every(({ candidate, mobile }) => (
    candidate?.status === 200 && mobile?.status === 200 && candidate.url && mobile.url
  ));
  if (!complete) throw Error('Missing desktop or mobile preview evidence');
  const pages = observations.map((p) => ({
    ...p, editorial: p.reference ? comparePage(p.reference, p.candidate) : null,
  }));
  const score = scoreAudit(root, pages, qualityPassed, libraries);
  if (!Number.isFinite(score.score) || score.score < 0 || score.score > score.scoreMaximum) throw Error('Invalid score');
  return {
    rubric: 'Visible automated DragoScore v2',
    auditedAt: new Date().toISOString(),
    ...provenance,
    branch,
    reference: live,
    preview,
    blockLibraries: libraries.blocks || [],
    templateLibraries: libraries.templates || [],
    viewports: sizes,
    ...score,
    routes: pages.map((p) => ({
      ...p,
      reference: p.reference ? compact(p.reference) : null,
      candidate: compact(p.candidate),
      mobile: compact(p.mobile),
    })),
  };
}

const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');

// EDS can still be deploying when a push starts. Only the preflight may wait.
// A change detected after measurement invalidates the entire run immediately.
export async function verifyRuntime(api, expectedHash, retries = 0, wait = delay) {
  const response = await api.get(`${preview}/scripts/scripts.js`, {
    timeout: 20000, maxRedirects: 0,
  });
  if (response.status() === 200 && hash(await response.body()) === expectedHash) return;
  if (retries > 0) {
    await wait(15000);
    await verifyRuntime(api, expectedHash, retries - 1, wait);
    return;
  }
  throw Error(`The deployed runtime at ${preview} does not match the audited checkout. Retry after deployment.`);
}

// A site revision predating Code Checks must earn no credit for the scorer's own checks.
export function checkSite(root) {
  const { scripts } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  if (!scripts?.check) {
    process.stderr.write('The audited checkout has no npm run check script. No project check credit.\n');
    return false;
  }
  const lint = spawnSync('npm', ['run', 'check'], { cwd: root, stdio: 'inherit' });
  if (lint.error || lint.status === null) throw Error('Could not run the project checks');
  return lint.status === 0;
}

async function main() {
  const [site = '.', output, captureDir] = process.argv.slice(2);
  if (!output) throw Error('Usage: npm run dragoscore -- <clean checkout> <output.json> [capture directory]');
  const root = resolve(site);
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim();
  if (git('status', '--porcelain')) throw Error(`Audit a clean ${branch} checkout to pin the repository evidence`);
  const commit = git('rev-parse', 'HEAD');
  const expected = process.env.DRAGOSCORE_SITE_SHA || git('rev-parse', `refs/remotes/origin/${branch}`);
  if (commit !== expected) throw Error(`The audited checkout must match the selected ${branch} commit`);
  const qualityCheckPassed = checkSite(root);
  const runtimeSha256 = hash(readFileSync(join(root, 'scripts/scripts.js')));
  let capture;
  if (captureDir) {
    await mkdir(captureDir);
    await Promise.all(['live', 'preview'].map((side) => mkdir(join(captureDir, side))));
    capture = (page, base, route, viewport) => saveCapture(page, base, route, viewport, captureDir);
  }
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext();
    await verifyRuntime(context.request, runtimeSha256, 4);
    const libraries = await inspectLibraries(context);
    // Reuse the live site's browser session and HTTP cache across the route manifest.
    const liveContext = await browser.newContext({ viewport: sizes.desktop });
    const pages = [];
    const failures = {};
    // Limit load on the live and preview sites to one route pair at a time.
    for (let i = 0; i < routes.length; i += 1) {
      const route = routes[i];
      process.stdout.write(`Auditing ${preview}${route} against ${live}${route}\n`);
      try {
        // eslint-disable-next-line no-await-in-loop
        const page = await inspectRoute(browser, liveContext, route, capture);
        pages.push(page);
        Object.entries(page.unavailable).forEach(([viewport, reason]) => {
          process.stderr.write(`Production ${viewport} unavailable for ${route}: ${reason}\n`);
        });
      } catch (error) {
        if (!capture) throw error;
        failures[route] = error.message;
        process.stderr.write(`${error.message}\n`);
      }
      if (i < routes.length - 1) {
        // Give the public sites a break between full-page media loads.
        // eslint-disable-next-line no-await-in-loop
        await delay(15000);
      }
    }
    await verifyRuntime(context.request, runtimeSha256);
    const provenance = {
      branch,
      preview,
      commit,
      scorerCommit: process.env.GITHUB_SHA,
      runtimeSha256,
      chromium: browser.version(),
      qualityCheckPassed,
      workflowRun: process.env.GITHUB_RUN_ID
        ? `https://github.com/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}` : null,
    };
    if (captureDir) {
      const unavailable = Object.fromEntries(pages.map((p) => [p.route, p.unavailable]));
      writeFileSync(join(captureDir, 'audit.json'), JSON.stringify({ ...provenance, failures, unavailable }, null, 2));
      if (process.env.GITHUB_OUTPUT) {
        writeFileSync(process.env.GITHUB_OUTPUT, 'visual_ready=true\n', { flag: 'a' });
      }
    }
    const missed = Object.keys(failures);
    if (missed.length) throw Error(`Incomplete site audit. Missing routes: ${missed.join(', ')}`);
    const report = buildReport(root, pages, qualityCheckPassed, provenance, libraries);
    // A failed or interrupted audit must leave an existing result intact.
    const temp = `${output}.${process.pid}.tmp`;
    writeFileSync(temp, `${JSON.stringify(report, null, 2)}\n`);
    renameSync(temp, output);
    process.stdout.write(`DragoScore ${report.score}/${report.scoreMaximum} for ${commit}\n`);
    if (process.env.GITHUB_STEP_SUMMARY) {
      writeFileSync(process.env.GITHUB_STEP_SUMMARY, renderSummary(report), { flag: 'a' });
    }
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => { process.stderr.write(`${error.stack}\n`); process.exitCode = 1; });
}
