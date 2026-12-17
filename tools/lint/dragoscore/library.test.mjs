import assert from 'node:assert/strict';
import {
  mkdir, mkdtemp, rm, writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { preview, routes } from './site.mjs';
import {
  catalogCoverage, inspectLibraries, inspectLibrarySheets, verifiedSheet,
} from './library.mjs';
import buildReport from './run.mjs';
import renderSummary from './summary.mjs';

test('both standard preview sheets are checked and only nonempty data rows count', async () => {
  const root = `${preview}/library/blocks.json`;
  const sidekick = `${preview}/tools/sidekick/library/blocks.json`;
  const sheet = { data: [null, {}, { name: ' ' }, { name: 'Hero', path: '/library/hero' }] };
  const probe = (replies) => inspectLibrarySheets({
    async get(url) {
      const [status, body] = replies[url];
      if (status === null) throw Error('Timeout');
      return { status: () => status, ok: () => status === 200, json: () => JSON.parse(body) };
    },
  }, 'blocks');
  const results = await probe({ [root]: [200, JSON.stringify(sheet)], [sidekick]: [404, ''] });
  assert.deepEqual(results, [
    {
      url: root, status: 200, entries: 1, rows: [{ name: 'Hero', path: '/library/hero' }],
    },
    {
      url: sidekick, status: 404, entries: 0, rows: [],
    },
  ]);
  const fallback = await probe({
    [root]: [200, '<html>'], [sidekick]: [200, JSON.stringify({ blocks: sheet })],
  });
  assert.equal(fallback[0].error, 'Could not read spreadsheet');
  assert.equal(fallback[1].entries, 1);
  const empty = await probe({ [root]: [200, '{"total":12,"data":[]}'], [sidekick]: [null, ''] });
  assert.ok(empty.every((result) => result.entries === 0));
  assert.equal(empty[1].error, 'Request failed');
});

test('catalogs combine paginated rows and inspect a DA starter once on the project preview', async () => {
  const starter = { key: 'Plan details', value: 'https://da.live/edit#/AdobeDrago/visible/library/templates/plan-details' };
  const pages = {
    '/library/blocks.json': { total: 3, offset: 0, data: [{ name: 'Cards Bento' }, {}] },
    '/library/blocks.json?offset=2': { total: 3, offset: 2, data: [{ name: 'Tabs (Plan Pricing)' }] },
    '/tools/sidekick/library/blocks.json': { data: [{ name: 'Duplicate', path: '/samples/cards-bento/' }] },
    '/library/templates.json': { data: [starter, { key: 'Elsewhere', value: 'https://da.live/edit#/other/repo/docs' }] },
    '/tools/sidekick/library/templates.json': {
      data: [
        { path: 'https://content.da.live/adobedrago/visible/library/templates/plan-details' },
        { path: 'https://main--visible--adobedrago.aem.page/library/templates/plan-details' },
        { path: '/library/templates/outdated' },
      ],
    },
  };
  const visited = [];
  const libraries = await inspectLibraries({
    request: {
      get: async (url) => {
        const key = url.slice(preview.length);
        assert.ok(pages[key], key);
        return { status: () => 200, ok: () => true, json: () => pages[key] };
      },
    },
    newPage: async () => ({
      goto: async (url) => {
        visited.push(url);
        const ok = !url.endsWith('outdated');
        return { ok: () => ok, status: () => (ok ? 200 : 404) };
      },
      url: () => visited.at(-1),
      locator: (selector) => {
        assert.equal(selector, 'head meta[name="template" i]');
        return { evaluateAll: (callback) => callback([{ content: 'Plan' }]) };
      },
      close: async () => {},
    }),
  });
  assert.deepEqual(visited, [`${preview}/library/templates/plan-details`, `${preview}/library/templates/outdated`]);
  assert.deepEqual(catalogCoverage(['cards', 'tabs-plan-pricing', 'cards-bento'], libraries.blocks), {
    total: 3, listed: ['cards-bento', 'tabs-plan-pricing'], unlisted: ['cards'],
  });
  assert.deepEqual(catalogCoverage(['plan-details', 'plan', 'outdated', 'elsewhere'], libraries.templates), {
    total: 4, listed: ['plan'], unlisted: ['elsewhere', 'outdated', 'plan-details'],
  });
});

test('incomplete sheets, unrelated columns and links to other sites give no credit', async () => {
  const sheets = await inspectLibrarySheets({
    get: async (url) => {
      if (url.includes('offset=')) return { ok: () => false, status: () => 503 };
      const data = url.includes('sidekick')
        ? { data: [{ description: 'Hero' }, { name: 'Cards', path: 'https://example.com/cards' }] }
        : { total: 2, data: [{ name: 'Hero' }] };
      return { ok: () => true, status: () => 200, json: () => data };
    },
  }, 'blocks');
  assert.equal(sheets[0].error, 'HTTP 503 at offset 1');
  assert.equal(sheets[1].entries, 0);
  assert.equal(sheets.some(verifiedSheet), false);
  assert.deepEqual(catalogCoverage(['cards', 'hero'], sheets), {
    total: 2, listed: [], unlisted: ['cards', 'hero'],
  });
});

test('the report includes unused code, CSS-only blocks and template files in coverage and scoring', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dragoscore-catalog-'));
  try {
    const files = {
      'blocks/cards/cards.css': '',
      'blocks/tabs/tabs.js': '',
      'blocks/docs/README.md': '',
      'templates/landing/landing.css': '',
      'templates/checkout.js': '',
      'styles/site.css': '',
      'styles/brand.css': '',
      'styles/fonts.css': '',
      'scripts/scripts.js': "document.body.classList.contains('site')",
    };
    await Promise.all(Object.entries(files).map(async ([path, contents]) => {
      const file = join(root, path);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, contents);
    }));
    const candidate = {
      blocks: [], variants: [], styles: [], template: 'unimplemented, brand, fonts', status: 200,
    };
    const observations = routes.map((route) => {
      const page = { ...candidate, url: preview + route };
      return { route, candidate: page, mobile: page };
    });
    const sheet = (names) => [{
      url: `${preview}/library/catalog.json`, status: 200, entries: names.length, rows: names.map((name) => ({ name })),
    }];
    const report = (blocks, templates) => buildReport(
      root,
      observations,
      true,
      { commit: 'abcdef' },
      { blocks: sheet(blocks), templates: sheet(templates) },
    );
    const partial = report(['cards', 'cards'], ['landing', 'site']);
    assert.deepEqual(partial.libraryCoverage.blocks, { total: 2, listed: ['cards'], unlisted: ['tabs'] });
    assert.deepEqual(partial.libraryCoverage.templates.unlisted, ['checkout']);
    partial.blockLibraries.push({
      url: `${preview}/tools/sidekick/library/blocks.json`, status: 404, entries: 0,
    });
    partial.templateLibraries[0].rows[0].starter = {
      previewUrl: `${preview}/library/templates/landing`, status: 200, templateIds: ['landing'],
    };
    const summary = renderSummary(partial);
    assert.ok(summary.includes('| templates | 2/3 | `landing`, `site` | `checkout` |'));
    assert.ok(summary.includes('| blocks | 1/2 | `cards` | `tabs` |'));
    assert.ok(summary.includes(`(<${preview}/tools/sidekick/library/blocks.json>) | 404 | 0 |`));
    assert.ok(summary.includes(`[landing](<${preview}/library/templates/landing>) | 200 | \`landing\` |`));
    assert.equal(partial.categories[1].checks[3].rating, 1.5);
    assert.equal(partial.categories[2].checks[3].rating, 1.67);
    const full = report(['cards', 'tabs'], ['site', 'checkout', 'landing']);
    assert.equal(full.categories[1].checks[3].rating, 2);
    assert.equal(full.categories[2].checks[3].rating, 2);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
