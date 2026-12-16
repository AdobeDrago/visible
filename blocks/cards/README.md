# cards

Library **cards** block. Purpose: grid of cards rendered as a list (`ul`/`li`).

## Authoring (Document Authoring)

Model: `standalone`

Single block table. One row per card. Cells:

- **Image cell** (optional): one picture only.
- **Text cell**: heading, text, links.

## Options

Add the option to the block name, e.g. `Cards (press)`.

| Option | Effect |
| --- | --- |
| *(none)* | Bordered cards in an auto-filling grid, 4:3 images on top. |
| `press` | Text-only press tiles: white rounded tiles with dark text, stacked below 768px, 2 per row from 768px, 3 per row above 1024px; tiles in a row share one height with the source link at the bottom, and an incomplete last row is centred (5 tiles = 3 + 2). The title is a bold-only paragraph or a heading. Made for a coloured section (e.g. section style `blue`). |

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

## Behaviour and fallbacks

- Same-origin images are optimised; Dynamic Media (Scene7) images go through the project DM renderer; other external images and SVGs are left as authored.
- `press` is designed without images; an image cell, if authored, still renders above the text.
- Unknown option names are ignored.

## Universal Editor fields

N/A (Document Authoring project)
