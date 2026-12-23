import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright-core';
import { comparableReference, inspectRoute, sizes } from './browser.mjs';
import {
  branch, live, preview, previewFor, routes, routeUrl,
} from './site.mjs';

const home = '/m/home';

test('only the production and temporary test branches can supply a preview', () => {
  assert.equal(previewFor('main'), 'https://main--visible--adobedrago.aem.page');
  assert.equal(previewFor('code-checks'), 'https://code-checks--visible--adobedrago.aem.page');
  assert.throws(() => previewFor('unrelated'), /Unsupported audit branch/);
});

test('the Visible page inventory maps each unique EDS path to its production URL', () => {
  assert.ok(routes.includes(home));
  assert.equal(new Set(routes).size, routes.length);
  routes.forEach((route) => {
    assert.match(route, /^\/(?:[\w-]+(?:\/[\w-]+)*)?$/);
    assert.equal(routeUrl(preview, route), `https://${branch}--visible--adobedrago.aem.page${route}`);
    assert.equal(routeUrl(live, route), `https://www.visible.com${route}`);
  });
});

test('a reference needs a visible title and enough text for a phrase', () => {
  const text = 'Wireless plans with unlimited data';
  assert.equal(comparableReference({ h1: 'Visible', text }), true);
  assert.equal(comparableReference({ h1: ' ', text }), false);
  assert.equal(comparableReference({ h1: 'Visible', text: 'See plans' }), false);
  assert.equal(comparableReference({ h1: 'Access Denied', text: 'Access denied to this server' }), false);
});

test('preview errors or redirects cannot establish an audited page', async () => {
  const unavailable = (status, final) => ({
    newPage: () => ({
      goto: () => ({ ok: () => status === 200, status: () => status }),
      url: () => final,
      close: () => {},
    }),
  });
  const blocked = unavailable(403, live + home);
  await assert.rejects(inspectRoute(unavailable(404, preview + home), blocked, home), /HTTP 404/);
  await assert.rejects(inspectRoute(unavailable(200, preview), blocked, home), /HTTP 200/);
  await assert.rejects(inspectRoute(unavailable(200, live + home), blocked, home), /HTTP 200/);
});

// Exercise the actual decorators against a small authored fixture with all requests intercepted.
const blocks = ['tabs-plan-pricing', 'tabs-coverage-map', 'cards-plan-facts', 'header'];
const previewHtml = (pricingOptions = '') => `<!doctype html>
<meta name="template" content="Plan page">
<link rel="stylesheet" href="/styles/brand.css">
${blocks.map((name) => `<link rel="stylesheet" href="/blocks/${name}/${name}.css">`).join('')}
<body class="plan-page">
<header><div class="header"></div></header>
<main><div class="section blue">
<h1>Visible</h1><h2>Compare plans</h2><h2 hidden>Hidden heading</h2>
<div class="tabs-plan-pricing ${pricingOptions}">
  <div><div>Monthly</div><div><h3>Visible</h3><p><strong>$25</strong></p><p><a href="/m/plans">Select plan</a></p></div></div>
  <div><div>Annual</div><div><h3>Visible</h3><p><strong>$275</strong></p></div></div>
</div>
<div class="tabs-coverage-map">
  <div><div>Basic</div><div><picture><img alt="Coverage map" loading="lazy" src="https://s7d1.scene7.com/is/image/visible/map"></picture></div></div>
  <div><div>Plus</div><div>Additional coverage</div></div>
</div>
<div class="cards-plan-facts">
  <div><div>Broadband facts</div><div><p><strong>Monthly price</strong> $25</p></div></div>
</div>
</div></main>
<footer></footer>
<script type="module">
  for (const name of ${JSON.stringify(blocks)}) {
    const block = document.querySelector('.' + name);
    const { default: decorate } = await import('/blocks/' + name + '/' + name + '.js');
    await decorate(block);
    block.dataset.blockName = name;
    block.dataset.blockStatus = 'loaded';
  }
  document.querySelector('.section').dataset.sectionStatus = 'loaded';
  setTimeout(() => {
    document.querySelector('footer').innerHTML =
      '<div data-block-name="footer" data-block-status="loaded"><a href="/">Home</a></div>';
  }, 200);
</script>`;

const assets = new Set(['/scripts/aem.js', '/styles/brand.css', ...blocks.flatMap((name) => (
  ['js', 'css'].map((ext) => `/blocks/${name}/${name}.${ext}`)
))]);

async function servePreview(request) {
  const { pathname } = new URL(request.request().url());
  if (assets.has(pathname)) return request.fulfill({ path: pathname.slice(1) });
  if (pathname === '/content/nav.plain.html') {
    return request.fulfill({
      contentType: 'text/html',
      body: '<div><a href="/">Home</a></div><div><ul><li><a href="/m/plans">Plans</a></li></ul></div>',
    });
  }
  if (pathname === '/is/image/visible/map') {
    return request.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>',
    });
  }
  if (pathname === home) return request.fulfill({ contentType: 'text/html', body: previewHtml() });
  return request.fulfill({ status: 404 });
}

test('pricing defaults keep the active tab, price and indicator aligned', async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.route('**/*', servePreview);
  const pricing = page.locator('.tabs-plan-pricing');
  const selected = pricing.getByRole('tab', { selected: true });
  const open = async (viewport, option) => {
    await page.setViewportSize(viewport);
    await page.route(preview + home, (route) => route.fulfill({
      contentType: 'text/html', body: previewHtml(`grouped-features ${option}`),
    }), { times: 1 });
    await page.goto(preview + home);
    await selected.waitFor();
  };
  const check = async (label, price) => {
    assert.equal(await selected.innerText(), label);
    assert.equal(await selected.evaluate((tab) => tab.tabIndex), 0);
    assert.equal(await pricing.getByRole('tab', { selected: false }).getAttribute('tabindex'), '-1');
    assert.equal(await pricing.getByRole('tabpanel').locator('strong').innerText(), price);
    const pill = await pricing.locator('.tabs-plan-pricing-indicator').boundingBox();
    assert.ok(Math.abs(pill.x - (await selected.boundingBox()).x) < 1);
  };

  await open(sizes.desktop, 'default-tab-2');
  await check('Annual', '$275');
  await selected.press('ArrowRight');
  await check('Monthly', '$25');
  assert.ok(await selected.evaluate((tab) => tab.matches(':focus')));
  await open(sizes.mobile, 'default-tab-2');
  await check('Annual', '$275');
  await pricing.getByRole('tab', { name: 'Monthly' }).click();
  await check('Monthly', '$25');
  await open(sizes.mobile, 'default-tab-3');
  await check('Monthly', '$25');
});

test('Chromium measures both viewports and exercises Visible controls after capture', async () => {
  const browser = await chromium.launch();
  try {
    const liveContext = await browser.newContext({ viewport: sizes.desktop });
    const liveRequests = [];
    await liveContext.route('**/*', (route) => {
      liveRequests.push(route.request().url());
      return route.fulfill({
        contentType: 'text/html',
        body: '<main><h1>Visible</h1><h2 hidden>Unpublished heading</h2><p>Choose a plan</p></main>',
      });
    });
    const fixture = {
      async newPage(options) {
        const page = await browser.newPage(options);
        await page.route('**/*', servePreview);
        return page;
      },
    };
    const captured = [];
    const recordCapture = async (page, base, route, size) => {
      assert.deepEqual(page.viewportSize(), size);
      assert.equal(page.url(), base + route);
      if (base === preview) {
        const selected = page.locator('main [role="tab"][aria-selected="true"]');
        assert.deepEqual(await selected.allTextContents(), ['Monthly', 'Basic']);
      }
      captured.push([base, size.width].join('/'));
    };
    const result = await inspectRoute(fixture, liveContext, home, recordCapture);
    assert.equal(new Set(captured).size, 4);
    assert.deepEqual(liveRequests, [live + home]);
    assert.equal(result.reference.text.includes('Unpublished heading'), false);
    [result.candidate, result.mobile].forEach((data) => {
      assert.ok(data.loadMs > 0);
      assert.deepEqual(data.headings, ['Visible', 'Compare plans']);
      assert.ok(data.nav && data.footer && data.brandTokens && data.templateApplied);
      assert.equal(data.sectionStyles, 1);
      assert.equal(data.planTabs, 2);
      assert.equal(data.coverageTabs, 2);
      assert.equal(data.planCards, 1);
      assert.equal(data.planFacts, 1);
      assert.ok(data.planLink && data.mapImage);
      assert.equal(data.dynamicImages, 1);
      assert.equal(data.legacyLinks, 0);
    });
    assert.ok(result.mobile.planChanges && result.mobile.coverageChanges);
    assert.ok(result.mobile.menuToggles);
    await liveContext.route('**/*', (route) => route.fulfill({ status: 403, body: 'Forbidden' }));
    const blocked = await inspectRoute(fixture, liveContext, home);
    assert.equal(blocked.reference, null);
    assert.equal(blocked.liveMobile, null);
    assert.equal(blocked.unavailable.desktop, blocked.unavailable.mobile);
    assert.equal(blocked.unavailable.mobile, `HTTP 403 | requested ${live + home} | final ${live + home}`);
    assert.equal(blocked.mobile.dynamicImages, result.mobile.dynamicImages);
  } finally {
    await browser.close();
  }
});
