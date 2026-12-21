# product-list

Custom block. Purpose: interactive product listing page (PLP) with filter chips, sort, a result count
and an empty state. It loads products from a data source and renders them as **`Cards (product)` device
tiles**, so a PLP looks the same as the device-brand grids (visible.com /m/apple).

Why a new block: `cards (product)` is a static, authored grid. A listing with facets, sort and a live
count needs data plus behaviour, and that is a different authoring contract (config rows, not product
rows). The tiles are not restyled: product-list builds `Cards (product)` rows, runs the cards block on
them and loads `blocks/cards/cards.css`. Only the toolbar, count and empty state are styled here.

## Authoring (Document Authoring)

Model: `standalone`. One key | value row per setting:

| Product List | |
| --- | --- |
| Source | `./data/smartphones.json` |
| Filters | `brand, os, condition=Pre-Owned, network5g:5G, esim:eSIM, deal:Deals` |
| Sort | `featured:Recommended, price-asc:Price low to high, price-desc:Price high to low` |
| Title | `Wearables` (optional) |

- **Source** (required for the sheet adapter): the product sheet. Use a path relative to the page (`./data/smartphones.json`
  next to /shop/smartphones). A plain-text path or a link both work. Never put a host in it.
- **Filters** (optional): a comma-separated list of sheet columns, shown as chips in that order. Leave it out for no chips.
  - `column`: one chip per value, the most common value first (e.g. `brand` gives Apple, Google, Samsung, …).
    If the column only holds yes/no values, you get a single chip that shows the "yes" products.
  - `column:Label`: the chip label for a yes/no column (`network5g:5G`).
  - `column=Value` or `column=A|B`: chips for only those values (`condition=Pre-Owned`). `column=Value:Label` relabels a single value.
  - Chips in one column are combined with OR, and different columns with AND (Apple + Google = both brands; Apple + 5G = Apple 5G phones).
    An **All** chip clears the selection. A chip that matches nothing still shows and leads to the empty state.
- **Sort** (optional): a comma-separated list of `key:Label`. The first entry is the default. Keys: `featured` (the sheet `position`),
  `price-asc`, `price-desc` (sale price), `name-asc`. The default is `featured`.
- **Title** (optional): an H2 above the list. With a title the tile names are H3; without one they are H2, so the page outline
  never skips a level after the page H1.
- Optional text rows: `Filter Label` (accessible name of the chip group, default "Filter products"),
  `Sort Label` ("Sort by"), `Count Text` ("Showing {count} of {total} products"), `Price Label` ("Full Price:"),
  `Empty Text`, `Clear Label`, `All Label`, `Error Text`.
- Adapter rows (see below): `Adapter`, `Endpoint`, `Header <name>`, `Category`, `Category Attribute`, `Product Path`, `Page Size`, `Sheet`.

Put the page H1 (or a hero) before the block as default content. Promo banners after the grid use their own blocks.

## Product sheet (what authors edit)

The sheet is a DA spreadsheet with one row per product, published as EDS sheet JSON
(`{"total","offset","limit","data":[…],":type":"sheet"}`). Column names follow the Adobe Commerce Optimizer /
Catalog Service `productView` fields where one exists. Values are text, and numbers are plain (`1799.00`, no `$`).

| Column | Meaning | Tile / use |
| --- | --- | --- |
| `sku` | product id (visible.com slug) | JSON-LD `sku` |
| `name` | product name without brand (`iPhone Duo`) | heading |
| `urlKey` | PDP slug | |
| `url` | product page URL (live visible.com PDP until PDPs are migrated) | heading link = tile link |
| `image`, `imageAlt` | product shot (Scene7 / Dynamic Media URL kept as is), alt text | tile image |
| `brand` | manufacturer | brand line, facet |
| `category` | `smartphones`, `wearables` | |
| `os` | `iOS`, `Android` (empty for watches) | facet |
| `condition` | `New`, `Pre-Owned` | facet |
| `network5g`, `esim`, `deal` | `yes` / `no` | facets |
| `badge` | promo text (`$200 off iPhone Holiday Special`) | badge line |
| `price` | sale (final) price | price line, sort, JSON-LD offer |
| `regularPrice` | list price; when higher than `price` it shows struck through | price line |
| `currency` | ISO code, `USD` | price format (`Intl.NumberFormat`) |
| `financingMonthly`, `financingTerm`, `financingApr` | monthly amount, months, APR % | `As low as $55.53/mo for 36 months at 0% APR` |
| `payIn4`, `payIn4Amount` | `yes` when Affirm pay-in-4 is offered; the bi-weekly amount when it is the only plan | `4 interest-free payments or as low as …` / `4 interest-free payments of $28.75 paid bi-weekly` |
| `position` | merchandising order | `featured` sort |
| `partNumber` | source part number (`PRD_CD_IPHONE_DUO`) | reference only |

Any other column can be used as a facet. Prices are data, never code.

## Rendering

Each product becomes a `Cards (product)` row (image | badge, brand, heading link, financing, `Full Price:` + price) and is
decorated by `blocks/cards/cards.js`, which outputs the same DOM and classes (`cards product`, `cards-list`,
`cards-product-*`) as the authored device grids. Scene7 images go through the project DM renderer.

- Toolbar: the chips are a `role="group"` of native `<button aria-pressed>` toggles (Tab between them; Enter/Space toggles).
  Sort is a labelled native `<select>`.
- Count: a `role="status"` live region (`Showing 17 of 48 phones`) is updated on every change, so screen readers announce it.
- Empty state: a message and a **Clear filters** button, which moves focus back to **All**.
- JSON-LD: an `ItemList` of `Product` + `Offer` (name, sku, image, url, brand, price, priceCurrency) in `<head>`, kept in step
  with the products shown.
- If the data cannot be loaded, the status shows the `Error Text` (console warning only).

## Data adapters (`scripts/product-list-adapters.js`)

The adapters live in `/scripts/`, not in this folder: a block folder only holds the block's own JS, CSS and docs.

Every adapter returns the same product model
(`sku, name, urlKey, url, image, imageAlt, brand, badge, price, regularPrice, currency, financing{…}, position, attributes{…}`),
so rendering, facets, sort and JSON-LD do not depend on where the data came from.

- `sheet` (default, active): fetches `Source` and maps one row to one product. All columns become `attributes`, which the facets use.
- `acco` (stub, **not active**: no page uses it, and it has not been run against a tenant): `Adapter | acco` posts
  the Catalog Service / Commerce Optimizer `productSearch` query to `Endpoint`. Request headers come only from
  `Header <name>` rows, for example `Header AC-View-ID` (Commerce Optimizer) or `Header Magento-Environment-Id`,
  `Header Magento-Store-View-Code`, `Header Magento-Website-Code`, `Header Magento-Store-Code` and `Header x-api-key`
  (Catalog Service). Check the header names against the current Commerce docs for your tenant. Only put public
  storefront values there: no secrets in block config or code. `Category` (+ `Category Attribute`, default `categoryPath`)
  becomes the `filter` clause, `Page Size` the `page_size` (default 100), and `Product Path` + `urlKey` builds the tile link.
  Facets and sort stay client-side over that result.

To add an adapter, write an async function in `scripts/product-list-adapters.js` that takes the block config and returns
an array of products in the model above, then add it to `ADAPTERS`. Authors select it by its key: `Adapter | <key>`.

### Mapping to ACCO `productSearch`

| Product model / sheet column | `productSearch` |
| --- | --- |
| `sku`, `name`, `urlKey` | `items.productView.sku`, `.name`, `.urlKey` |
| `image`, `imageAlt` | `items.productView.images(roles: ["small_image"]) { url label }` (first image) |
| `price` | `items.productView.price.final.amount.value` (simple), `priceRange.minimum.final.amount.value` (complex) |
| `regularPrice` | `…price.regular.amount.value` / `priceRange.minimum.regular.amount.value` |
| `currency` | `…final.amount.currency` |
| `brand`, `os`, `condition`, `network5g`, `esim`, `deal`, `badge`, `financing*`, `payIn4*` | `items.productView.attributes(roles: ["visible_in_plp"]) { name value }`: attribute codes with the same names (store-side requirement: create them and expose them in the storefront catalog) |
| `category` | `filter: [{ attribute: "categoryPath", eq: "smartphones" }]` |
| `position` | the order of `items` for the category (or `sort: [{ attribute: "position", direction: ASC }]`) |
| Filters chips | `facets { attribute title buckets { title … on ScalarBucket { count } } }`: one bucket per chip. Server-side filtering would send the selected chips as `filter` clauses (`in: [...]` per attribute, which ANDs across attributes, the same semantics as the chips) |
| Sort `price-asc` / `price-desc` | `sort: [{ attribute: "price", direction: ASC | DESC }]` |
| `total` count | `total_count` |

When the storefront moves to the drop-ins, `@dropins/storefront-product-discovery` (`SearchResults`) can replace the adapter.
Its product-item slot should render the `cards product` DOM (see blocks/cards/README.md) so the look stays the same.

## Behaviour and fallbacks

- Missing or unknown `Sort` keys fall back to `featured`. Unknown adapter, missing `Source` or a failed fetch: the error text shows instead of the grid.
- A product without `url` renders a tile without a link. Without `image`, the text uses the full tile width. Without `price`, there is no price line.
- No `Filters` row: no chips; the sort stays.
- DA quick-edit: the block content is generated, and all styles use class selectors (no sibling or child combinators on editable elements).

## Universal Editor fields

N/A (Document Authoring project)

