import { loadCSS, readBlockConfig } from '../../scripts/aem.js';
import decorateCards from '../cards/cards.js';
import loadProducts, { isYes } from '../../scripts/product-list-adapters.js';

/*
 * product-list: interactive product listing (PLP). Products come from a data adapter (EDS
 * sheet now, Commerce Optimizer productSearch later); tiles are rendered in the authored
 * `Cards (product)` row shape and decorated by the cards block, so they share its markup and
 * CSS. Prices and product copy are data, never code. See README.md for the contract.
 */

const SORTS = {
  featured: { label: 'Featured', compare: (a, b) => a.position - b.position },
  'price-asc': { label: 'Price low to high', compare: (a, b) => (a.price ?? Infinity) - (b.price ?? Infinity) },
  'price-desc': { label: 'Price high to low', compare: (a, b) => (b.price ?? -Infinity) - (a.price ?? -Infinity) },
  'name-asc': { label: 'Name A to Z', compare: (a, b) => a.name.localeCompare(b.name) },
};

const DEFAULT_LABELS = {
  allLabel: 'All',
  filterLabel: 'Filter products',
  sortLabel: 'Sort by',
  priceLabel: 'Full Price:',
  countText: 'Showing {count} of {total} products',
  emptyText: 'No products match the selected filters.',
  clearLabel: 'Clear filters',
  errorText: 'Products could not be loaded. Please try again later.',
};

const FLAG = /^(yes|no|y|n|true|false|1|0)$/i;

let instance = 0;

const text = (v) => (Array.isArray(v) ? v.join(', ') : String(v ?? '')).trim();

const el = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== false) node.setAttribute(k, v === true ? '' : v);
  });
  node.append(...children.filter((c) => c !== null && c !== undefined));
  return node;
};

/** `brand, os, condition=Pre-Owned, network5g:5G` -> [{ column, values, label }] */
function parseFilters(value) {
  return text(value).split(',').map((s) => s.trim()).filter(Boolean)
    .map((spec) => {
      // eslint-disable-next-line security/detect-unsafe-regex
      const m = spec.match(/^([^=:]+)(?:=([^:]+))?(?::(.+))?$/);
      if (!m) return null;
      return {
        column: m[1].trim().toLowerCase(),
        values: m[2] ? m[2].split('|').map((v) => v.trim()).filter(Boolean) : null,
        label: m[3] ? m[3].trim() : '',
      };
    })
    .filter(Boolean);
}

/** `featured:Recommended, price-asc` -> [{ key, label }] (unknown keys are dropped) */
function parseSorts(value) {
  const list = text(value).split(',').map((s) => s.trim()).filter(Boolean)
    .map((spec) => {
      const [key, ...label] = spec.split(':');
      const k = key.trim().toLowerCase();
      return SORTS[k] ? { key: k, label: label.join(':').trim() || SORTS[k].label } : null;
    })
    .filter(Boolean);
  return list.length ? list : [{ key: 'featured', label: SORTS.featured.label }];
}

/**
 * Facet chips from the filter specs and the data. A yes/no column gives one chip (matches
 * "yes"); other columns give one chip per value (most products first) unless values are
 * listed in the spec.
 */
function buildFacets(specs, products) {
  return specs.map((spec) => {
    const values = products.map((p) => p.attributes[spec.column] || '').filter(Boolean);
    const flag = !spec.values && values.length > 0 && values.every((v) => FLAG.test(v));
    let chips;
    if (flag) {
      const match = (p) => isYes(p.attributes[spec.column]);
      chips = [{ label: spec.label || spec.column, match }];
    } else {
      let list = spec.values;
      if (!list) {
        const counts = new Map();
        values.forEach((v) => counts.set(v, (counts.get(v) || 0) + 1));
        list = [...counts.keys()]
          .sort((a, b) => counts.get(b) - counts.get(a) || a.localeCompare(b));
      }
      chips = list.map((v) => ({
        label: spec.values && spec.values.length === 1 && spec.label ? spec.label : v,
        match: (p) => (p.attributes[spec.column] || '').toLowerCase() === v.toLowerCase(),
      }));
    }
    return { column: spec.column, chips };
  }).filter((f) => f.chips.length);
}

function formatter(currency) {
  const locale = document.documentElement.lang || 'en-US';
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency: currency || 'USD' });
  } catch (e) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  }
}

/** Financing line (cards `cards-product-finance`), from data only. */
function financing(product, fmt) {
  const f = product.financing;
  if (f.monthly !== null) {
    const p = el('p', {}, f.payIn4 ? '4 interest-free payments or as low as ' : 'As low as ', el('strong', {}, `${fmt.format(f.monthly)}/mo`));
    if (f.term !== null) p.append(` for ${f.term} months`);
    if (f.apr !== null) p.append(` at ${f.apr}% APR`);
    return p;
  }
  if (f.payIn4Amount !== null) {
    return el('p', {}, '4 interest-free payments of ', el('strong', {}, fmt.format(f.payIn4Amount)), ' paid bi-weekly');
  }
  return null;
}

/** One product in the authored `Cards (product)` row shape: image cell | text cell. */
function productRow(product, labels, headingLevel) {
  const fmt = formatter(product.currency);
  const imageCell = el('div');
  if (product.image) {
    const img = el('img', { alt: product.imageAlt || '', loading: 'lazy' });
    img.src = product.image; // lazy + detached: not fetched before cards.js swaps in the DM picture
    imageCell.append(el('picture', {}, img));
  }
  const name = product.url ? el('a', { href: product.url }, product.name) : product.name;
  const body = el(
    'div',
    {},
    product.badge ? el('p', {}, product.badge) : null,
    el('p', {}, product.brand || ' '),
    el(`h${headingLevel}`, {}, name),
    financing(product, fmt),
  );
  if (product.price !== null) {
    const price = el('p', {}, labels.priceLabel, el('br'));
    if (product.regularPrice !== null && product.regularPrice > product.price) {
      price.append(
        el('del', {}, el('span', { class: 'product-list-sr' }, 'Original price '), fmt.format(product.regularPrice)),
        ' ',
        el('span', { class: 'product-list-sr' }, 'Sale price '),
      );
    }
    price.append(fmt.format(product.price));
    body.append(price);
  }
  return el('div', {}, product.image ? imageCell : null, body);
}

/** ItemList JSON-LD (Product / Offer) for the products currently shown. */
function updateJsonLd(id, name, products) {
  let script = document.head.querySelector(`script[data-product-list="${id}"]`);
  if (!script) {
    script = el('script', { type: 'application/ld+json', 'data-product-list': id });
    document.head.append(script);
  }
  const abs = (u) => (u ? new URL(u, window.location.href).href : undefined);
  script.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    numberOfItems: products.length,
    itemListElement: products.map((p, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      item: {
        '@type': 'Product',
        name: [p.brand, p.name].filter(Boolean).join(' '),
        sku: p.sku,
        image: abs(p.image),
        url: abs(p.url),
        brand: p.brand ? { '@type': 'Brand', name: p.brand } : undefined,
        offers: p.price !== null ? {
          '@type': 'Offer',
          price: p.price.toFixed(2),
          priceCurrency: p.currency,
          url: abs(p.url),
        } : undefined,
      },
    })),
  });
}

export default async function decorate(block) {
  instance += 1;
  const id = `product-list-${instance}`;
  const raw = readBlockConfig(block);
  const config = {};
  Object.entries(raw).forEach(([k, v]) => { config[k] = text(v); });
  // a text path (./data/x.json) resolves against the page URL; a link is already absolute
  if (config.source) config.source = new URL(config.source, window.location.href).href;
  const labels = { ...DEFAULT_LABELS };
  Object.keys(DEFAULT_LABELS).forEach((key) => {
    const k = key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
    if (config[k]) labels[key] = config[k];
  });
  const sorts = parseSorts(config.sort);
  const headingLevel = config.title ? 3 : 2;

  const status = el('p', { class: 'product-list-status', role: 'status' });
  const grid = el('div', { class: 'cards product' });
  const title = config.title ? el('h2', { class: 'product-list-title' }, config.title) : null;
  block.replaceChildren(...[title, status].filter(Boolean));

  let products;
  try {
    [products] = await Promise.all([
      loadProducts(config),
      loadCSS(`${window.hlx.codeBasePath}/blocks/cards/cards.css`),
    ]);
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn(e);
    status.textContent = labels.errorText;
    return;
  }

  // tiles: built once in the cards row shape and decorated by the cards block
  products.forEach((p) => grid.append(productRow(p, labels, headingLevel)));
  decorateCards(grid);
  const list = grid.querySelector('.cards-list');
  const items = new Map();
  [...list.children].forEach((li, i) => items.set(products[i], li));

  // filter chips: one toggle group, OR within a column, AND across columns
  const facets = buildFacets(parseFilters(config.filters), products);
  const active = new Set();
  const filterGroup = el('div', { class: 'product-list-filters', role: 'group', 'aria-label': labels.filterLabel });
  const allChip = el('button', { type: 'button', class: 'product-list-chip', 'aria-pressed': 'true' }, labels.allLabel);
  const chipButtons = [];
  if (facets.length) {
    filterGroup.append(allChip);
    facets.forEach((facet) => {
      filterGroup.append(el('span', { class: 'product-list-divider', 'aria-hidden': 'true' }));
      facet.chips.forEach((chip) => {
        const button = el('button', { type: 'button', class: 'product-list-chip', 'aria-pressed': 'false' }, chip.label);
        chipButtons.push({ button, chip, column: facet.column });
        filterGroup.append(button);
      });
    });
  }

  const select = el('select', { id: `${id}-sort`, class: 'product-list-select' });
  sorts.forEach((s) => select.append(el('option', { value: s.key }, s.label)));
  const sortWrap = el('div', { class: 'product-list-sort' }, el('label', { for: `${id}-sort` }, labels.sortLabel), select);

  const clear = el('button', { type: 'button', class: 'button secondary product-list-clear' }, labels.clearLabel);
  const empty = el('div', { class: 'product-list-empty', hidden: true }, el('p', {}, labels.emptyText), clear);

  const toolbar = el('div', { class: 'product-list-toolbar' }, facets.length ? filterGroup : null, sortWrap);
  block.replaceChildren(...[title, toolbar, status, grid, empty].filter(Boolean));

  const listName = config.title || document.querySelector('h1')?.textContent.trim() || document.title;

  function render() {
    const byColumn = new Map();
    chipButtons.filter(({ button }) => active.has(button)).forEach(({ chip, column }) => {
      if (!byColumn.has(column)) byColumn.set(column, []);
      byColumn.get(column).push(chip.match);
    });
    const sort = SORTS[select.value] || SORTS.featured;
    const shown = products
      .filter((p) => [...byColumn.values()].every((matches) => matches.some((m) => m(p))))
      .sort((a, b) => sort.compare(a, b) || a.position - b.position);
    list.replaceChildren(...shown.map((p) => items.get(p)));
    allChip.setAttribute('aria-pressed', String(active.size === 0));
    chipButtons.forEach(({ button }) => button.setAttribute('aria-pressed', String(active.has(button))));
    status.textContent = labels.countText
      .replace('{count}', shown.length)
      .replace('{total}', products.length);
    empty.hidden = shown.length > 0;
    grid.hidden = shown.length === 0;
    updateJsonLd(id, listName, shown);
  }

  allChip.addEventListener('click', () => { active.clear(); render(); });
  clear.addEventListener('click', () => {
    active.clear();
    render();
    allChip.focus();
  });
  chipButtons.forEach(({ button }) => button.addEventListener('click', () => {
    if (active.has(button)) active.delete(button);
    else active.add(button);
    render();
  }));
  select.addEventListener('change', render);
  render();
}
