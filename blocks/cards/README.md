# cards

Library **cards** block. Purpose: grid of cards rendered as a list (`ul`/`li`).

## Authoring (Document Authoring)

Model: `standalone`

Single block table. One row per card. Cells:

- **Image cell** (optional): one picture only.
- **Text cell**: heading, text, links.

## Options

Add the option to the block name, e.g. `Cards (press)` or `Cards (product)`.

| Option | Effect |
| --- | --- |
| *(none)* | Bordered cards in an auto-filling grid, 4:3 images on top. |
| `press` | Text-only press tiles: white rounded tiles with dark text, stacked below 768px, 2 per row from 768px, 3 per row above 1024px; tiles in a row share one height with the source link at the bottom, and an incomplete last row is centred (5 tiles = 3 + 2). The title is a bold-only paragraph or a heading. Made for a coloured section (e.g. section style `blue`). |
| `product` | Device tiles (visible.com "Shop Apple" grid): white rounded tiles with a soft shadow. Below 768px a horizontal tile (image left, text left-aligned); from 768px three tiles per row (max 918px, centred) with the image on top and centred text. The whole tile is clickable through the heading link. |

### Press tile structure (`press`)

One text cell per row:

1. Bold title: the award or headline (a heading such as H3, or a bold paragraph).
2. Article title paragraph.
3. Source link paragraph: plain link to the article (link text = outlet, e.g. `Clark.com`).

### Example (visible.com about us)

| Cards (press) |
| --- |
| **Winner, Best Cheap Unlimited Phone Plan of 2025** / Best Phone Plans: Get Exactly What You Want at the Cheapest Price / [Clark.com](https://clark.com/cell-phones/best-cell-phone-plans-deals/) |
| **Award or headline** / Article title / [Tomsguide.com](https://www.tomsguide.com/...) |

(`/` marks a new paragraph inside the cell.) Keep the source link as a plain link (not bold or italic) so it is not turned into a button.

### Product tile structure (`product`)

Two cells per row: **image** (one picture, product on a white background; shown 1:1, not cropped) | **text**:

1. Badge paragraph, e.g. `5G` (optional).
2. Brand paragraph, e.g. `Apple`.
3. Heading (H3) with the product name **linked to the product page**. This link is the tile link: the
   whole tile is clickable, but it stays one link (one tab stop, its name is the product name).
4. Financing paragraph, e.g. `As low as **$24.92/mo** for 12 months at 0% APR` (bold the amount; one
   paragraph, use a line break for a second line). Optional.
5. Secondary link paragraph, e.g. `[Prequalify with Affirm](https://...)` (plain link; it stays
   clickable on its own above the tile link). Optional.
6. Price paragraph: `Full Price:` + line break + `$299.00` (the line after the break is larger). Always
   the last text paragraph.

How the parts are recognised: paragraphs above the heading are badge(s) then brand (the one right above
the heading); below the heading, a paragraph that is only a link is a secondary link, the last other
paragraph is the price, and anything in between is financing. Keep links plain (not bold or italic).

| Cards (product) | |
| --- | --- |
| ![Watch SE](image) | 5G / Apple / ### [Watch SE](https://www.visible.com/buy/phones/apple-watch-se-2022) / As low as **$24.92/mo** for 12 months at 0% APR / [Prequalify with Affirm](https://...) / Full Price:⏎$299.00 |

Prices and product data are authored content (no prices in code); they go stale until they come from
commerce (below).

### Later: product data from commerce (same visual contract)

The authored rows are a stand-in for a catalog query. To source the tiles from Adobe Commerce /
Adobe Commerce Optimizer, replace the `Cards (product)` table (keep the section, heading and filter links)
with a commerce product-list block built on the Product Discovery drop-in
(`@dropins/storefront-product-discovery`, `SearchResults` container) configured with the category or
filter (e.g. brand Apple, category iPhone / Watch). Its product-item slot renders the **same DOM** this
block produces, and the wrapper keeps the classes `cards product`, so `cards.css` styles it unchanged:

```html
<div class="cards product block"><ul>
  <li>
    <div class="cards-card-image"><picture>…product image…</picture></div>
    <div class="cards-card-body">
      <p class="cards-product-badge">5G</p>
      <p class="cards-product-brand">Apple</p>
      <h3 class="cards-product-name"><a href="/buy/phones/{urlKey}">{name}</a></h3>
      <p class="cards-product-finance">As low as <strong>{monthly}</strong> for {term} months at {apr} APR</p>
      <p class="cards-product-link"><a href="…">Prequalify with Affirm</a></p>
      <p class="cards-product-price">Full Price:<br>{price}</p>
    </div>
  </li>
</ul></div>
```

Field mapping: image = product image; badge = a product attribute (e.g. network `5G`); brand = the
manufacturer attribute; name + link = product name and URL key (PDP); price = final price formatted with
`Intl.NumberFormat`; financing = term/APR attributes or a financing service. Store-side requirement: those
attributes must be exposed in the storefront catalog. Until then, authors keep the rows up to date.

## Behaviour and fallbacks

- Same-origin images are optimised; Dynamic Media (Scene7) images go through the project DM renderer; other external images and SVGs are left as authored.
- `press` is designed without images; an image cell, if authored, still renders above the text.
- `product` without a heading link: the tile is not clickable (no empty link is added). Without an
  image cell, the text uses the full tile width.
- Unknown option names are ignored.

## Universal Editor fields

N/A (Document Authoring project)
