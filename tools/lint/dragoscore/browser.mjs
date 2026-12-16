/* global document, window -- Playwright evaluates DOM observations in the page. */
import { preview, live, routeUrl } from './site.mjs';

export const sizes = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };

// Evaluate in Chromium on both sites. Preserve repeated block instances and variants.
function snapshot() {
  const main = document.querySelector('main, [role="main"]');
  const shown = (el) => el.checkVisibility({ visibilityProperty: true })
    && el.getClientRects().length > 0;
  const visible = (selector) => [...main.querySelectorAll(selector)].filter(shown);
  const headings = visible('h1,h2');
  const title = headings.find((h) => h.tagName === 'H1');
  const blocks = visible('[data-block-name][data-block-status="loaded"]');
  const links = [...document.querySelectorAll('main a[href], header nav a[href], footer a[href]')];
  const styles = [...document.styleSheets].filter((sheet) => sheet.href && !sheet.disabled)
    .map((sheet) => new URL(sheet.href).pathname);
  const css = window.getComputedStyle(document.body);
  const template = document.querySelector('meta[name="template"]')?.content || '';
  const ids = template.toLowerCase().split(',').map((id) => id.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')).filter(Boolean);
  const images = visible('picture img').filter((img) => img.complete && img.naturalWidth > 0);
  return {
    loadMs: window.performance.getEntriesByType('navigation')[0]?.loadEventEnd || null,
    text: main.innerText,
    headings: headings.map((el) => el.innerText),
    h1: title?.innerText || '',
    h1Top: title ? Math.round(title.getBoundingClientRect().top + window.scrollY) : null,
    fits: document.documentElement.scrollWidth <= window.innerWidth + 1,
    blocks: blocks.map((el) => el.dataset.blockName),
    variants: blocks.flatMap((el) => [...el.classList]
      .filter((cls) => cls !== 'block' && cls !== el.dataset.blockName)
      .map((cls) => `${el.dataset.blockName}.${cls}`)),
    template,
    templateApplied: ids.length > 0 && ids.every((id) => document.body.classList.contains(id)),
    sectionStyles: visible(':scope > .section[data-section-status="loaded"]')
      .filter((el) => [...el.classList].some((cls) => cls !== 'section' && !cls.endsWith('-container'))).length,
    styles,
    brandTokens: ['--background-color', '--body-font-family', '--color-brand-blue']
      .every((token) => css.getPropertyValue(token).trim()),
    nav: Boolean(document.querySelector('header nav a[href]')),
    footer: Boolean(document.querySelector('footer a[href]')),
    links: links.length,
    legacyLinks: links.filter((el) => {
      if (!URL.canParse(el.href, document.baseURI)) return true;
      const url = new URL(el.href, document.baseURI);
      return /(^|\.)da\.live$/.test(url.hostname) || ['localhost', '127.0.0.1'].includes(url.hostname)
        || url.pathname.startsWith('/content/');
    }).length,
    planTabs: visible('.tabs-plan-pricing [role="tab"]').length,
    coverageTabs: visible('.tabs-coverage-map [role="tab"]').length,
    planCards: visible('.tabs-plan-pricing-card')
      .filter((card) => card.querySelector('.tabs-plan-pricing-price')?.innerText.trim()).length,
    planLink: visible('.tabs-plan-pricing-select a[href]').some((el) => {
      if (!URL.canParse(el.href)) return false;
      const url = new URL(el.href);
      return url.protocol === 'https:' && !url.username && !url.password
        && (url.origin === window.location.origin || /(^|\.)visible\.com$/.test(url.hostname))
        && url.pathname !== '/' && url.pathname !== window.location.pathname
        && !url.pathname.startsWith('/content/') && Boolean(el.innerText.trim());
    }),
    planFacts: visible('.cards-plan-facts-row').filter((row) => (
      row.querySelector('.cards-plan-facts-row-label')?.innerText.trim()
      && row.querySelector('.cards-plan-facts-row-value')?.innerText.trim()
    )).length,
    mapImage: images.some((img) => img.closest('.tabs-coverage-map-map')),
    dynamicImages: images.filter((img) => {
      const url = new URL(img.currentSrc);
      return url.protocol === 'https:' && (url.pathname.startsWith('/is/image/')
        || (/^delivery-p\d+-e\d+\.adobeaemcloud\.com$/.test(url.hostname)
          && url.pathname.startsWith('/adobe/assets/urn:')));
    }).length,
    eagerImage: Boolean(main.querySelector('img[loading="eager"], img[fetchpriority="high"]')),
    lazyImages: main.querySelectorAll('img[loading="lazy"]').length,
  };
}

// Verify focus, selection and the controlled panel together, not just a changing class.
async function switchTab(page, block) {
  const tab = page.locator(`main .${block} [role="tablist"] [role="tab"][aria-selected="true"]:visible`).first();
  if (!await tab.count()) return false;
  // Keep the original node after the selector stops matching it.
  const original = await tab.elementHandle();
  await original.press('ArrowRight');
  return original.evaluate((before) => {
    const after = document.activeElement;
    const prior = document.getElementById(before.getAttribute('aria-controls'));
    const panel = document.getElementById(after.getAttribute('aria-controls'));
    return Boolean(after !== before && before.closest('[role="tablist"]').contains(after)
      && after.matches('[role="tab"][aria-selected="true"]') && after.tabIndex === 0
      && before.getAttribute('aria-selected') === 'false' && before.tabIndex === -1
      && prior?.getAttribute('aria-hidden') === 'true' && !prior.getClientRects().length
      && panel?.matches('[role="tabpanel"][aria-hidden="false"]')
      && panel.getAttribute('aria-labelledby') === after.id && panel.getClientRects().length);
  });
}

async function toggleMenu(page) {
  const button = page.locator('header nav button.nav-hamburger:visible').first();
  if (!await button.count() || await button.getAttribute('aria-expanded') !== 'false') return false;
  await button.press('Enter');
  const opened = await button.evaluate((el) => {
    const menu = document.getElementById(el.getAttribute('aria-controls'));
    return el.getAttribute('aria-expanded') === 'true' && Boolean(menu)
      && [...menu.querySelectorAll('a[href], button')].some((item) => item.getClientRects().length);
  });
  await button.press('Escape');
  return opened && button.evaluate((el) => document.activeElement === el
    && el.getAttribute('aria-expanded') === 'false'
    && document.getElementById(el.getAttribute('aria-controls'))?.getClientRects().length === 0);
}

// Trigger lazy media even without screenshot capture so the same evidence is measured.
async function loadMedia() {
  const images = new Set();
  const root = document.documentElement;
  for (let y = 0; y < Math.min(root.scrollHeight, 30000); y += window.innerHeight) {
    window.scrollTo({ top: y, behavior: 'instant' });
    // eslint-disable-next-line no-await-in-loop
    await new Promise((done) => { setTimeout(done, 100); });
    Array.from(document.images).forEach((img) => {
      const rect = img.getBoundingClientRect();
      if (img.currentSrc && rect.width && rect.bottom > 0 && rect.top < window.innerHeight
        && rect.right > 0 && rect.left < window.innerWidth) images.add(img);
    });
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
  // Slow or broken media should lose its evidence without invalidating an entire page.
  await Promise.race([
    Promise.all([...images].map((img) => img.decode().catch(() => {}))),
    new Promise((done) => { setTimeout(done, 20000); }),
  ]);
  await document.fonts.ready;
}

class PageUnavailable extends Error {}

async function loadPage(page, base, route) {
  const url = routeUrl(base, route);
  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
  const final = new URL(page.url());
  const expected = new URL(url);
  const knownOrigin = final.origin === expected.origin
    || (base === live && final.origin === expected.origin.replace('://www.', '://'));
  if (response?.status() !== 200 || !knownOrigin
    || (final.pathname.replace(/\/$/, '') || '/') !== route) {
    throw new PageUnavailable(`HTTP ${response?.status() ?? 'unknown'} | requested ${url} | final ${final.href}`);
  }
  await page.locator('main, [role="main"]').first().waitFor({ timeout: 15000 });
  if (base === preview) {
    // Empty/uninitialized EDS markup cannot establish a completed audit.
    await page.waitForFunction(() => {
      const sections = [...document.querySelectorAll('main > .section')];
      return sections.length && sections.every((el) => el.dataset.sectionStatus === 'loaded');
    }, null, { timeout: 30000 });
  }
  await page.waitForLoadState('load', { timeout: 30000 });
  if (base === preview) {
    // EDS starts the footer after the last section. Still grade a missing or slow fragment.
    try {
      await page.waitForFunction(() => ['header', 'footer'].every((tag) => {
        const region = document.querySelector(`body > ${tag}`);
        return !region || region.querySelector(`[data-block-name="${tag}"][data-block-status="loaded"]`);
      }), null, { timeout: 5000 });
    } catch (error) {
      if (error.name !== 'TimeoutError') throw error;
    }
  }
  await page.evaluate(() => document.fonts.ready.then(() => true));
  return { url: final.href, status: response.status() };
}

// A 200 interstitial must not count as a reference or supply an editorial denominator.
export function comparableReference({ h1, text }) {
  const title = h1.trim();
  const error = /^(?:access denied|forbidden|page not found|just a moment|verify you are human|request blocked)\b/i;
  const words = text.normalize('NFKC').match(/[\p{L}\p{N}]+/gu) || [];
  return Boolean(title) && !error.test(title) && words.length >= 3;
}

async function observe(page, response, base, route, viewport, capture) {
  await page.evaluate(loadMedia);
  const data = await page.evaluate(snapshot);
  if (!data.text.trim() || (base === live && !comparableReference(data))) {
    throw new PageUnavailable(`Missing comparable page content at ${response.url}`);
  }
  if (capture) await capture(page, base, route, viewport);
  const runControls = base === preview && viewport === sizes.mobile;
  const keys = runControls ? {
    planChanges: await switchTab(page, 'tabs-plan-pricing'),
    coverageChanges: await switchTab(page, 'tabs-coverage-map'),
    menuToggles: await toggleMenu(page),
  } : {};
  return {
    ...response, ...data, ...keys,
  };
}

async function inspectPreview(browser, route, viewport, capture) {
  // Fresh preview contexts preserve independent desktop and mobile load timings.
  const page = await browser.newPage({ viewport });
  try {
    const response = await loadPage(page, preview, route);
    return await observe(page, response, preview, route, viewport, capture);
  } finally {
    await page.close();
  }
}

async function inspectLive(context, route, capture) {
  const page = await context.newPage();
  let desktop;
  try {
    const response = await loadPage(page, live, route);
    desktop = await observe(page, response, live, route, sizes.desktop, capture);
    // Use the same live document for the two responsive captures.
    await page.setViewportSize(sizes.mobile);
    await page.evaluate(async () => {
      window.scrollTo({ top: 0, behavior: 'instant' });
      await new Promise((resolve) => {
        window.requestAnimationFrame(() => window.requestAnimationFrame(resolve));
      });
      await document.fonts.ready;
    });
    const mobile = await observe(page, response, live, route, sizes.mobile, capture);
    return { desktop, mobile };
  } catch (error) {
    if (error instanceof PageUnavailable || error.name === 'TimeoutError'
      || error.message.startsWith('page.goto: net::ERR_')) {
      const failure = { unavailable: error.message.split('\n')[0] };
      return { desktop: desktop || failure, mobile: failure };
    }
    throw error;
  } finally {
    await page.close();
  }
}

export async function inspectRoute(browser, liveContext, route, capture) {
  const results = await Promise.allSettled([
    inspectLive(liveContext, route, capture),
    inspectPreview(browser, route, sizes.desktop, capture),
  ]);
  const failures = results.filter((r) => r.status === 'rejected');
  if (failures.length) throw Error(failures.map((r) => r.reason.message).join('\n'));
  const { desktop: reference, mobile: liveMobile } = results[0].value;
  const candidate = results[1].value;
  const mobile = await inspectPreview(browser, route, sizes.mobile, capture);
  const unavailable = {};
  if (reference.unavailable) unavailable.desktop = reference.unavailable;
  if (liveMobile.unavailable) unavailable.mobile = liveMobile.unavailable;
  return {
    route,
    unavailable,
    reference: reference.unavailable ? null : reference,
    candidate,
    mobile,
    liveMobile: liveMobile.unavailable ? null
      : { url: liveMobile.url, status: liveMobile.status, h1Top: liveMobile.h1Top },
  };
}
