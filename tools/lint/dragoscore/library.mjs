import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { preview, previewFor } from './site.mjs';

// Authored absolute links may use main. Fetch their paths on the selected branch.
const projectOrigins = new Set([preview, previewFor('main')].flatMap((url) => [
  url, url.replace('.aem.page', '.aem.live'),
]));

const slug = (text) => text.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const textCell = (value) => (typeof value === 'string' ? value.trim() : '');

// Map Visible authoring links onto the audited preview. A matching display
// name on a link to another repository isn't evidence of a Visible listing.
function previewPath(path, sheetUrl) {
  if (!path || !URL.canParse(path, sheetUrl)) return '';
  const url = new URL(path, sheetUrl);
  if (url.username || url.password) return '';
  if (projectOrigins.has(url.origin)) return url.pathname;
  const prefix = '/adobedrago/visible/';
  let source = '';
  if (url.origin === 'https://content.da.live') source = url.pathname;
  if (url.origin === 'https://da.live' && url.pathname === '/edit') {
    [source] = url.hash.slice(1).split('?');
  }
  return source.toLowerCase().startsWith(prefix) ? source.slice(prefix.length - 1) : '';
}

async function readSheet(api, url, kind) {
  const sheet = {
    url, status: null, entries: 0, rows: [],
  };
  let offset = 0;
  let total;
  try {
    for (;;) {
      // EDS offsets count source rows, including empty ones.
      const pageUrl = offset ? `${url}?offset=${offset}` : url;
      // eslint-disable-next-line no-await-in-loop
      const response = await api.get(pageUrl, { timeout: 10000, maxRedirects: 0 });
      if (!offset) sheet.status = response.status();
      if (!response.ok()) {
        if (offset) sheet.error = `HTTP ${response.status()} at offset ${offset}`;
        break;
      }
      // eslint-disable-next-line no-await-in-loop
      const json = await response.json();
      const page = json?.[kind] ?? json;
      if (!Array.isArray(page?.data) || Number(page.offset ?? 0) !== offset) {
        sheet.error = 'Unexpected spreadsheet response';
        break;
      }
      if (!offset) total = Number(page.total ?? page.data.length);
      if (!Number.isSafeInteger(total) || total !== Number(page.total ?? total)
        || total < offset + page.data.length) {
        sheet.error = 'Inconsistent spreadsheet total';
        break;
      }
      page.data.forEach((row) => {
        const name = textCell(row?.name) || textCell(row?.key);
        const path = textCell(row?.path) || textCell(row?.value);
        if (path ? previewPath(path, url) : slug(name)) sheet.rows.push({ name, path });
      });
      offset += page.data.length;
      if (offset === total) break;
      if (!page.data.length) {
        sheet.error = 'Incomplete spreadsheet';
        break;
      }
    }
  } catch {
    sheet.error = sheet.status === null ? 'Request failed' : 'Could not read spreadsheet';
  }
  sheet.entries = sheet.rows.length;
  return sheet;
}

export function inspectLibrarySheets(api, kind) {
  return Promise.all(['/library', '/tools/sidekick/library']
    .map((base) => readSheet(api, `${preview}${base}/${kind}.json`, kind)));
}

// Keep partial observations in the report, but don't score an incomplete sheet.
export function verifiedSheet(sheet) {
  return sheet.status === 200 && !sheet.error && sheet.entries > 0;
}

async function readStarter(page, url) {
  const result = { previewUrl: url, status: null, templateIds: [] };
  try {
    const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
    result.status = response?.status() ?? null;
    if (response?.ok() && page.url() === url) {
      const names = await page.locator('head meta[name="template" i]').evaluateAll((tags) => (
        tags.map((tag) => tag.content)
      ));
      result.templateIds = names.flatMap((name) => name.split(',')).map(slug).filter(Boolean);
    } else if (response?.ok()) result.error = 'Starter redirected';
  } catch {
    result.error = 'Could not inspect starter';
  }
  return result;
}

export async function inspectLibraries(context) {
  const [blocks, templates] = await Promise.all(['blocks', 'templates']
    .map((kind) => inspectLibrarySheets(context.request, kind)));
  const starters = new Map();
  templates.filter(verifiedSheet).forEach((sheet) => sheet.rows.forEach((row) => {
    const path = previewPath(row.path, sheet.url);
    if (!path) return;
    const url = preview + path;
    if (!starters.has(url)) starters.set(url, []);
    starters.get(url).push(row);
  }));
  if (starters.size) {
    const page = await context.newPage();
    try {
      const urls = [...starters.keys()];
      for (let i = 0; i < urls.length; i += 1) {
        const url = urls[i];
        // Visit each distinct starter once on the same browser tab.
        // eslint-disable-next-line no-await-in-loop
        const observation = await readStarter(page, url);
        starters.get(url).forEach((row) => { row.starter = observation; });
      }
    } finally {
      await page.close();
    }
  }
  return { blocks, templates };
}

export function codeTemplates(root, runtime, pages) {
  const folder = join(root, 'templates');
  const names = new Set();
  if (existsSync(folder)) {
    readdirSync(folder, { withFileTypes: true }).forEach((entry) => {
      const { name } = entry;
      if (entry.isDirectory() && ['css', 'js', 'html'].some((ext) => (
        existsSync(join(folder, name, `${name}.${ext}`))
      ))) names.add(name);
      if (entry.isFile() && /\.(css|js|html)$/.test(name)) names.add(name.replace(/\.[^.]+$/, ''));
    });
  }
  // EDS applies template names as body classes. Exclude the shared Visible
  // stylesheets, which load independently of page metadata.
  const shared = new Set(['brand', 'fonts', 'styles', 'lazy-styles']);
  const bodyClasses = [...runtime.matchAll(/body\.classList\.contains\(['"]([\w-]+)['"]\)/g)]
    .map((match) => match[1]);
  const observed = pages.flatMap(({ candidate }) => (candidate.template || '').split(',').map(slug));
  [...bodyClasses, ...observed].forEach((name) => {
    if (name && !shared.has(name) && existsSync(join(root, 'styles', `${name}.css`))) names.add(name);
  });
  return [...names].sort();
}

export function catalogCoverage(inventory, sheets) {
  const implemented = new Set(inventory);
  const matched = new Set();
  sheets.filter(verifiedSheet).forEach((sheet) => (sheet.rows || []).forEach((row) => {
    if (row.starter && (row.starter.status !== 200 || row.starter.error)) return;
    if (row.starter?.templateIds.length) {
      row.starter.templateIds.filter((id) => implemented.has(id)).forEach((id) => matched.add(id));
      return;
    }
    const path = previewPath(row.path, sheet.url);
    if (row.path && !path) return;
    const leaf = (path.split('/').filter(Boolean).pop() || '').replace(/(?:\.plain)?\.html$/i, '');
    const name = implemented.has(slug(leaf)) ? slug(leaf) : slug(textCell(row.name));
    if (implemented.has(name)) matched.add(name);
  }));
  const listed = [...matched].sort();
  const unlisted = [...implemented].filter((id) => !matched.has(id)).sort();
  return { total: implemented.size, listed, unlisted };
}
