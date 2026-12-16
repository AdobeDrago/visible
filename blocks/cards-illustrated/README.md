# cards-illustrated

Custom **cards** block. Purpose: Centered feature tiles: illustration above a short heading.

## Authoring (Document Authoring)

Model: `standalone`

Single block table. Content: One row per tile. Cells: illustration picture | text (heading with optional footnote superscripts, optional paragraph). A single cell with the picture first is also accepted.

## Options

Add the option to the block name, e.g. `Cards Illustrated (inline-icon)`.

### `inline-icon`

An icon sits to the left of the heading and text, and the text is left aligned. Same authoring as the default: one row per tile, icon picture | heading + optional paragraph. The look follows the content:

- **Checklist** (H3 + paragraph; /plans "Included in all plans", /plans/annual): 20px icon, 16/24 bold heading, 13/18 copy. Stacked on mobile, 2 tiles per row from 768px, 3 per row above 1024px (4 per row when there are exactly 4 tiles). A short last row is centred (5 tiles = 3 + 2). Tiles are at most 403px wide. On a dark band (`navy`, `dark-blue`, `blue`, `blue-gradient` section, e.g. /shop/home-internet, /visible-fiber) the icon is 28px and the copy 16/24.
- **Feature list** (heading only, no paragraph; fiber "plan includes"): one column, 24px icons, 16/24 regular text, 20px between rows.
- **Pictogram grid** (H4 + paragraph; /5g-home-internet "All the good stuff"): 151px pictogram beside the text, 2 columns from 768px.

| Cards Illustrated (inline-icon) | |
| --- | --- |
| checkmark icon | H3 `Unlimited everything, no hidden fees` / `Get the unlimited data, messages and minutes you love...` |
| checkmark icon | H3 `99% of the US population covered` / `Visible is by Verizon...` |

A repeated decorative icon (e.g. a checkmark) can have empty alt text, as the heading carries the meaning.

## Looks without an option

- **Illustrations** (heading only; /home "All plans include"): the wide illustration (330x128) above a centred 24/32 heading, all tiles in one row from 768px.
- **Description tiles** (heading + paragraph; /about-us, /plans/base, /plans/plus, /deals/trade-in, /free-trial): a 128px square pictogram, a 24/32 heading (30/38 from 768px) and 18/28 medium copy. 2 tiles per row from 768px. From 1024px they sit in one row, or 3 per row when there are more than 4 tiles. A paragraph holding only a CTA does not count: bold link = primary button, italic link = secondary button.
- **On a cyan band** (`cyan` section; /plans/plus international benefits): white rounded tiles with a 40px icon top left and left-aligned text.

## Example

| Cards Illustrated | |
| --- | --- |
| illustration picture | H3 `Unlimited data, talk, text & hotspot<sup>1, 2</sup>` |
| illustration picture | H3 `Same payment every month<sup>11</sup>` |

## Behaviour and fallbacks

- Empty rows and cells are skipped. A picture authored inside the text cell is lifted out as the illustration.
- Give each illustration meaningful alt text. It is the only text alternative for the image.

## Universal Editor fields

N/A (Document Authoring project)
