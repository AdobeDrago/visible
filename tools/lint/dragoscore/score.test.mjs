import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  mkdir, mkdtemp, rm, writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  branch, live, preview, routes, routeUrl,
} from './site.mjs';
import buildReport, { checkSite, verifyRuntime } from './run.mjs';
import { comparePage, performanceBudgetCheck } from './score.mjs';
import renderSummary from './summary.mjs';

function sample(base, route) {
  return {
    h1: 'Visible wireless',
    status: 200,
    url: routeUrl(base, route),
    headings: ['Visible wireless', 'Available plans'],
    text: 'Visible wireless plans are available today.',
    h1Top: 40,
    loadMs: 650,
    fits: true,
    links: 2,
    legacyLinks: 0,
    blocks: [],
    variants: [],
    styles: [],
    template: '',
    planTabs: 0,
    coverageTabs: 0,
  };
}

function observations() {
  return routes.map((route) => ({
    route,
    reference: sample(live, route),
    candidate: sample(preview, route),
    liveMobile: sample(live, route),
    mobile: sample(preview, route),
  }));
}

test('budget credit uses the measured route pairs and the limits for each viewport', () => {
  const budget = { desktopMs: 500, mobileMs: 800 };
  const pair = (desktopMs, mobileMs) => ({
    candidate: { loadMs: desktopMs }, mobile: { loadMs: mobileMs },
  });
  const rate = (...pages) => performanceBudgetCheck(pages, budget).rating;
  assert.equal(performanceBudgetCheck([pair(100, 100)], undefined).rating, 0);
  const invalid = performanceBudgetCheck([], { desktopMs: -2 });
  assert.equal(invalid.rating, 0);
  assert.match(invalid.evidence[0], /load-budget.json/);
  assert.equal(rate(pair(null, 500), pair(100, 0)), 0);
  assert.equal(rate(pair(200, 700), pair(200, null)), 1);
  assert.equal(rate(pair(501, 800), pair(500, 801)), 2);
  assert.equal(rate(pair(500, 801), pair(499, 800)), 3);
  assert.equal(rate(pair(501, 800), pair(499, 800)), 3);
  assert.equal(rate(pair(500, 800), pair(499, 799)), 4);
});

test('editorial comparison normalizes headings, counts duplicates once per occurrence and compares unique trigrams', () => {
  const reference = {
    ...sample(live, routes[0]), headings: ['Plans', 'PLANS', 'Visible   Plus'], text: 'a b c a b c',
  };
  const candidate = {
    ...sample(preview, routes[0]), headings: ['plans', 'Visible Plus'], text: 'A B C',
  };
  assert.deepEqual(comparePage(reference, candidate), {
    headingsMatched: 2, headingsTotal: 3, phrasesMatched: 1, phrasesTotal: 3, h1Matches: true,
  });
  assert.throws(() => comparePage({ ...reference, text: ' ' }, candidate), /no comparable/);
});

test('runtime verification waits only for deployment and rejects later drift', async () => {
  const expected = createHash('sha256').update('current').digest('hex');
  const responses = [[200, 'old'], [200, 'current'], [200, 'drift'], [403, 'current']];
  const api = {
    get(url) {
      assert.equal(url, `${preview}/scripts/scripts.js`);
      const [status, body] = responses.shift();
      return { status: () => status, body: () => Buffer.from(body) };
    },
  };
  await verifyRuntime(api, expected, 1, (ms) => assert.equal(ms, 15000));
  await assert.rejects(verifyRuntime(api, expected), /does not match/);
  await assert.rejects(verifyRuntime(api, expected), /does not match/);
  assert.equal(responses.length, 0);
});

test('neither a failed nor missing mobile preview can produce a score', () => {
  const pages = observations();
  pages[0].mobile.status = 404;
  assert.throws(() => buildReport('.', pages, true, {}), /preview evidence/);
  pages[0].mobile = null;
  assert.throws(() => buildReport('.', pages, true, {}), /preview evidence/);
});

test('a missing or duplicate route cannot produce a score', () => {
  const pages = observations();
  assert.throws(() => buildReport('.', [...pages, pages[0]], true, {}), /route/);
  assert.throws(() => buildReport('.', pages.slice(1), true, {}), /route/);
  pages[0] = { ...pages[0], route: '/not-in-scope' };
  assert.throws(() => buildReport('.', pages, true, {}), /route/);
});

test('two preview libraries still earn a single availability level and retain both observations', () => {
  const libraries = ['/library/blocks.json', '/tools/sidekick/library/blocks.json']
    .map((url) => ({ url, status: 200, entries: 2 }));
  const report = buildReport('.', observations(), true, { commit: 'feedcafe' }, { blocks: libraries });
  assert.deepEqual(report.blockLibraries, libraries);
  assert.equal(report.categories[1].checks[3].rating, 1);
  assert.ok(report.categories[1].checks[3].evidence[0].includes(libraries[1].url));
});

test('run summary shows the score, evidence and route comparisons from this audit', () => {
  const report = buildReport('.', observations(), true, { commit: '0123456789abcdef', scorerCommit: 'feedcafe' });
  const summary = renderSummary(report);
  assert.equal(report.badgeMessage, `${Math.round(report.score)}/100`);
  assert.ok(summary.includes(`## DragoScore ${report.score}/100`));
  assert.equal(report.branch, branch);
  assert.equal(report.reference, 'https://www.visible.com');
  assert.ok(summary.includes('EDS preview measurements'));
  assert.equal(report.preview, preview);
  assert.ok(summary.includes(`${branch}@0123456789ab`));
  assert.ok(summary.includes(`[${routes[0]}](<${preview}${routes[0]}>) | 650 ms | 650 ms | Yes |`));
  assert.ok(summary.includes('/blob/feedcafe/tools/lint/dragoscore/EVIDENCE.md'));
  assert.ok(summary.includes(`| EDS capability | ${report.edsCapability} | 90 |`));
  report.categories.forEach(({
    name, points, weight, checks,
  }) => {
    assert.ok(summary.includes(`${name} (${points}/${weight} points)`));
    checks.forEach((check) => {
      assert.ok(summary.includes(`| ${check.name} | ${check.rating}/${check.maximum} |`));
      check.evidence.forEach((item) => assert.ok(summary.includes(item)));
    });
  });
  assert.ok(summary.includes('| Block library coverage | 0/2 | No verified evidence |'));
  routes.forEach((route) => assert.ok(summary.includes(`| \`${route}\` | 2/2 | 4/4 |`)));
  const headings = routes.length * 2;
  const phrases = routes.length * 4;
  assert.ok(summary.includes(`| **Compared routes** | ${headings}/${headings} | ${phrases}/${phrases} |`));
});

test('live denials preserve all preview routes and use only measured editorial evidence', () => {
  const pages = observations();
  pages.forEach((p) => {
    p.liveMobile = null;
    p.unavailable = { mobile: 'HTTP 403' };
  });
  const total = pages.length;
  const report = buildReport('.', pages, true, { commit: '0123456789abcdef' });
  assert.deepEqual(report.coverage, { desktop: total, mobile: 0, total });
  assert.equal(report.editorialMatching, 5);
  assert.equal(report.editorial.headingsTotal, 2 * total);
  assert.equal(report.routes.length, total);
  assert.equal(report.categories[7].checks[0].rating, 4);
  assert.ok(report.categories[7].checks[0].evidence.includes(`${total}/${total} available live H1s match`));
  assert.equal(report.edsCapability, buildReport('.', observations(), true, {}).edsCapability);
  assert.equal(report.badgeMessage, `${Math.round(report.score)}/100*`);
  assert.ok(renderSummary(report).includes('The `*` on the badge'));
  assert.ok(renderSummary(report).includes(`${total}/${total} desktop and 0/${total} mobile`));
  assert.ok(renderSummary(report).includes('HTTP 403'));

  pages.forEach((p) => {
    p.reference = null;
    p.unavailable.desktop = 'HTTP 403';
  });
  const blocked = buildReport('.', pages, true, { commit: '0123456789abcdef' });
  assert.equal(blocked.editorialMatching, null);
  assert.equal(blocked.routes[0].editorial, null);
  assert.equal(blocked.scoreMaximum, 95);
  assert.ok(Number.isFinite(blocked.score));
  assert.equal(blocked.badgeMessage, `${Math.round(blocked.score)}/95*`);
  assert.match(renderSummary(blocked), /Editorial matching \| Unavailable/);
});

test('an older site checkout cannot borrow the scorer checkout’s project checks', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'visible-checks-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(join(root, 'package.json'), JSON.stringify({ scripts: { lint: 'eslint .' } }));
  assert.equal(checkSite(root), false);
});

test('every check has an attainable denominator and workflow scoring excludes skill settings', () => {
  const report = buildReport('.', observations(), true, {});
  assert.equal(report.categories[0].checks.length, 3);
  assert.doesNotMatch(JSON.stringify(report.categories), /skill/i);
  assert.equal(report.categories[0].points, report.categories[0].weight);
  report.categories.forEach((group) => {
    group.checks.forEach(({ maximum, rating }) => {
      assert.ok(maximum > 0 && maximum <= 4 && rating >= 0 && rating <= maximum);
    });
    const earned = group.checks.reduce((sum, c) => sum + c.rating / c.maximum, 0);
    assert.ok(Math.abs(group.points - group.weight * (earned / group.checks.length)) < 0.01);
  });
});

test('live title and layout mismatches cost demonstration points only', () => {
  const pages = observations();
  const full = buildReport('.', pages, true, {});
  pages.forEach((page) => {
    page.candidate.h1 = 'Unrelated';
    page.mobile.h1Top += 80;
  });
  const titles = buildReport('.', pages, true, {});
  assert.ok(titles.pageDemonstration < full.pageDemonstration);
  assert.equal(titles.categories[7].checks[1].rating, 4);
  pages.forEach((page) => { page.mobile.h1Top += 1; });
  const mismatched = buildReport('.', pages, true, {});
  assert.ok(mismatched.pageDemonstration < titles.pageDemonstration);
  assert.equal(mismatched.edsCapability, full.edsCapability);
  assert.equal(mismatched.editorialMatching, full.editorialMatching);
});

test('score changes with measured behavior and wording using the 90/5/5 weights', () => {
  const pages = observations();
  const before = buildReport('.', pages, false, {});
  assert.equal(before.categories.flatMap((g) => g.checks).length, 31);
  assert.equal(before.editorialMatching, 5);
  assert.equal(before.categories[1].checks[3].rating, 0);
  assert.ok(before.edsCapability <= 90 && before.pageDemonstration <= 5);
  assert.ok(Math.abs(before.score - before.edsCapability - before.pageDemonstration - 5) < 0.02);
  pages.forEach((page) => {
    page.candidate.headings = ['Unrelated'];
    page.candidate.text = 'different promotional copy';
  });
  const wording = buildReport('.', pages, false, {});
  assert.equal(wording.editorialMatching, 0);
  assert.equal(Number((before.score - wording.score).toFixed(2)), 5);
  pages[0].mobile.planChanges = true;
  pages[0].mobile.coverageChanges = true;
  // Flags alone do not prove that useful content or controls were rendered.
  const empty = buildReport('.', pages, false, {});
  assert.equal(empty.score, wording.score);
  [pages[0].mobile, pages[0].candidate].forEach((p) => {
    Object.assign(p, {
      blocks: ['tabs-plan-pricing', 'tabs-coverage-map', 'cards-plan-facts'],
      nav: true,
      footer: true,
      planTabs: 2,
      planCards: 3,
      coverageTabs: 2,
      planFacts: 4,
      mapImage: true,
      planLink: true,
      dynamicImages: 2,
    });
  });
  pages[0].mobile.menuToggles = true;
  const after = buildReport('.', pages, false, {});
  assert.ok(after.edsCapability > wording.edsCapability);
  assert.ok(after.pageDemonstration > wording.pageDemonstration);
  assert.equal(after.categories[4].checks[1].rating, 4);
  assert.equal(after.categories[4].checks[3].rating, 3);
  assert.equal(after.categories[5].checks[0].rating, 3);
  assert.equal(after.categories[5].checks[1].rating, 3);
  assert.equal(after.categories[7].checks[2].rating, 3);
  assert.ok(!('text' in after.routes[0].reference));
  pages[0].mobile.planFacts = 2;
  pages[0].mobile.planLink = false;
  pages[0].mobile.dynamicImages = 0;
  pages[0].mobile.mapImage = false;
  const broken = buildReport('.', pages, false, {});
  assert.equal(broken.categories[4].checks[1].rating, 1);
  assert.equal(broken.categories[4].checks[3].rating, 2);
  assert.equal(broken.categories[5].checks[0].rating, 2);
  assert.equal(broken.categories[5].checks[1].rating, 2);
});

test('reuse requires separate instances and documented options', () => {
  const pages = observations();
  const { mobile, candidate } = pages[0];
  [mobile, candidate].forEach((p) => {
    p.blocks = ['cards-bento', 'unknown', 'unknown'];
    p.variants = ['cards-bento.navy', 'unknown.red', 'unknown.red'];
  });
  const reuse = () => buildReport('.', pages, true, {}).categories[1].checks[1].rating;
  assert.equal(reuse(), 1);
  candidate.blocks.push('cards-bento');
  candidate.variants.push('cards-bento.internal', 'cards-bento.internal');
  assert.equal(reuse(), 2);
  candidate.variants.push('cards-bento.navy');
  assert.equal(reuse(), 3);
});

test('missing template implementations and visual comparisons earn no credit', () => {
  const pages = observations();
  const baseline = buildReport('.', pages, true, {});
  pages[0].candidate.template = 'not-implemented';
  pages[0].candidate.templateApplied = true;
  pages[0].pixelmatch = { matching: 1 };
  const extra = buildReport('.', pages, true, {});
  assert.equal(extra.score, baseline.score);
  assert.deepEqual(extra.categories, baseline.categories);
});

test('unimplemented integrations and missing prerequisites cannot earn higher levels', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'visible-score-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'blocks'));
  await mkdir(join(root, 'scripts'));
  const script = join(root, 'scripts/consented.js');
  await writeFile(script, '// loadScript("placeholder");\n/* import "./future.js"; */');
  const report = () => buildReport(root, observations(), true, {});
  const empty = report();
  assert.equal(empty.categories[0].points, 0);
  assert.equal(empty.categories[5].checks[1].rating, 0);
  assert.equal(empty.categories[6].checks[2].rating, 0);
  await writeFile(script, 'loadScript("https://example.org/analytics.js");');
  // Loader source by itself cannot prove the delayed and gated second level.
  assert.equal(report().categories[6].checks[2].rating, 1);
});
