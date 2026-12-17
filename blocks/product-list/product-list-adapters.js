/**
 * Data adapters for the product-list block. Each adapter loads products and normalizes them to
 * one product model, so rendering, facets, sort and JSON-LD do not depend on the data source.
 *
 * Product model:
 * {
 *   sku, name, urlKey, url, image, imageAlt, brand, badge,
 *   price, regularPrice (numbers or null), currency,
 *   financing: { monthly, term, apr, payIn4, payIn4Amount },
 *   position (number), attributes: { <lower-case column / attribute name>: string }
 * }
 */

const YES = /^(yes|y|true|1)$/i;

/** Number from a sheet cell ("1,799.00", "$24.92", "0") or null when empty / not a number. */
export function toNumber(value) {
  if (value === undefined || value === null || String(value).trim() === '') return null;
  const n = Number(String(value).replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? n : null;
}

export const isYes = (value) => YES.test(String(value || '').trim());

/* ---------------- sheet adapter (active) ---------------- */

/** One EDS sheet row -> product. Column names mirror the ACCO productView fields. */
function fromSheetRow(row, index) {
  const attributes = {};
  Object.entries(row).forEach(([k, v]) => { attributes[k.toLowerCase()] = String(v ?? '').trim(); });
  const a = attributes;
  return {
    sku: a.sku || a.urlkey || `item-${index + 1}`,
    name: a.name || '',
    urlKey: a.urlkey || '',
    url: a.url || '',
    image: a.image || '',
    imageAlt: a.imagealt || '',
    brand: a.brand || '',
    badge: a.badge || '',
    price: toNumber(a.price),
    regularPrice: toNumber(a.regularprice),
    currency: a.currency || 'USD',
    financing: {
      monthly: toNumber(a.financingmonthly),
      term: toNumber(a.financingterm),
      apr: toNumber(a.financingapr),
      payIn4: isYes(a.payin4),
      payIn4Amount: toNumber(a.payin4amount),
    },
    position: toNumber(a.position) ?? index + 1,
    attributes,
  };
}

/**
 * Loads an EDS sheet (DA spreadsheet published as JSON). Accepts a single sheet
 * ({ data: [...] }) or a multi-sheet (first sheet, or the one named in `config.sheet`).
 * @param {object} config block config (`source` = resolved URL of the .json)
 */
async function loadSheet(config) {
  if (!config.source) throw new Error('product-list: no Source configured');
  const resp = await fetch(config.source);
  if (!resp.ok) throw new Error(`product-list: ${config.source} returned ${resp.status}`);
  const json = await resp.json();
  let rows = json.data;
  if (json[':type'] === 'multi-sheet') {
    const name = config.sheet || (json[':names'] || [])[0];
    rows = json[name]?.data;
  }
  return (rows || []).map(fromSheetRow);
}

/* ---------------- acco adapter (stub, not used by any page yet) ---------------- */

/**
 * Adobe Commerce Optimizer / Catalog Service `productSearch`. Not active: no page configures
 * `Adapter | acco` yet and it has not been run against a tenant. Endpoint and request headers
 * come from the authored config (rows `Endpoint` and `Header <name>`, e.g. `Header AC-View-ID`
 * for Commerce Optimizer, or `Header Magento-Environment-Id` / `Header Magento-Store-View-Code`
 * / `Header x-api-key` for Catalog Service). Only public storefront headers belong there: never
 * put secrets in block config or code. Filtering and sorting stay client side (one request for
 * the category, `Page Size` items), so the block behaves the same as with the sheet.
 */
const PRODUCT_SEARCH = `query productSearch($phrase: String!, $filter: [SearchClauseInput!], $pageSize: Int) {
  productSearch(phrase: $phrase, filter: $filter, page_size: $pageSize) {
    total_count
    items {
      productView {
        sku
        name
        urlKey
        images(roles: ["small_image"]) { url label }
        attributes(roles: ["visible_in_plp"]) { name value }
        ... on SimpleProductView {
          price { final { amount { value currency } } regular { amount { value currency } } }
        }
        ... on ComplexProductView {
          priceRange {
            minimum { final { amount { value currency } } regular { amount { value currency } } }
          }
        }
      }
    }
  }
}`;

/** productSearch item -> product (attribute names = the sheet's extra columns). */
export function fromProductView(view, index, config = {}) {
  const attributes = {};
  (view.attributes || []).forEach(({ name, value }) => {
    attributes[String(name).toLowerCase()] = Array.isArray(value) ? value.join(', ') : String(value ?? '');
  });
  const price = view.price || view.priceRange?.minimum || {};
  const image = (view.images || [])[0] || {};
  const a = attributes;
  return fromSheetRow({
    ...attributes,
    sku: view.sku,
    name: view.name,
    urlKey: view.urlKey,
    url: view.urlKey && config.productPath
      ? `${config.productPath.replace(/\/$/, '')}/${view.urlKey}`
      : '',
    image: image.url || '',
    imageAlt: image.label || view.name,
    brand: a.brand || a.manufacturer || '',
    price: price.final?.amount?.value ?? '',
    regularPrice: price.regular?.amount?.value ?? '',
    currency: price.final?.amount?.currency || 'USD',
    position: index + 1,
  }, index);
}

async function loadAcco(config) {
  if (!config.endpoint) throw new Error('product-list: acco adapter needs an Endpoint');
  const headers = { 'Content-Type': 'application/json' };
  Object.entries(config).forEach(([key, value]) => {
    if (key.startsWith('header-') && value) headers[key.slice(7)] = value;
  });
  const filter = config.category ? [{ attribute: config.categoryAttribute || 'categoryPath', eq: config.category }] : [];
  const resp = await fetch(config.endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      query: PRODUCT_SEARCH,
      variables: { phrase: config.phrase || '', filter, pageSize: Number(config.pageSize) || 100 },
    }),
  });
  if (!resp.ok) throw new Error(`product-list: productSearch returned ${resp.status}`);
  const { data, errors } = await resp.json();
  if (errors?.length) throw new Error(`product-list: ${errors[0].message}`);
  const items = data?.productSearch?.items || [];
  return items.map((item, i) => fromProductView(item.productView, i, config));
}

export const ADAPTERS = { sheet: loadSheet, acco: loadAcco };

/**
 * Loads products with the configured adapter (default `sheet`).
 * @param {object} config block config
 * @returns {Promise<object[]>} normalized products
 */
export default function loadProducts(config) {
  const adapter = ADAPTERS[(config.adapter || 'sheet').toLowerCase()];
  if (!adapter) throw new Error(`product-list: unknown adapter ${config.adapter}`);
  return adapter(config);
}
