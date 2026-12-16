# columns-media-banner

Custom **columns** block. Purpose: Single rounded horizontal card with an image column and a text column (heading, text, CTA).

## Authoring (Document Authoring)

Model: `standalone`

Single block table. Content: One row with two cells: image cell | text cell (heading, paragraph, optional CTA link). The image may be authored in either cell; extra rows render as extra banners.

## Supported variations

- `dark`: dark-blue (#0c0172) promo card, white copy, white pill CTA; image above copy on mobile.
- `light`: white bordered bento tile, ink copy; copy above image on mobile, image anchored to the card bottom.

- `plain`: no card fill, border or radius; the copy takes the section colours (ink on white, white on a `navy` / `dark-blue` section, where buttons invert to white pills). Image runs edge to edge; rows abut and the copy padding sets the spacing. Use one row per banner and alternate the cell order to alternate the image side (row 1 image | text, row 2 text | image). Below 1024px the cells stack in the authored order (an image | text row shows the image first, a text | image row the copy first). Strong links render as primary buttons, emphasised links as secondary. `plain` skips the `dark`/`light` default.
- `background-image`: the picture cell becomes the backdrop of the whole card (decorative, hidden from screen readers) and the text cells sit side by side on top of it (stacked on mobile). Use it with two text cells: the first is the centred highlight (bold text in it shows as a large figure, e.g. `**$55**/mo`), the second holds a list that renders with check marks. Copy is white over the picture, so use a dark backdrop (as the source bundle gradient); the dark default (dark-blue fill) shows while it loads. Cells stack centred below 1024px. Without a picture cell the option has no effect.

Add options to the block name, e.g. `Columns Media Banner (plain)`. Without a colour variant, a banner that shares its section with a `cards-bento` block renders `light`; otherwise `dark`.

## Responsive images

The image cell may hold up to three pictures in the order desktop, tablet, mobile (two = desktop, mobile).
Only one shows: mobile below 768px, tablet 768-1023px, desktop from 1024px.

## Example

| Columns Media Banner |
| --- | --- |
| 1-3 pictures (desktop, tablet, mobile) | H2 `Home internet & mobile starting at $55/mo` / paragraph / link `Get Started` |

`plain` (alternating benefit rows, /m/plans/base):

| Columns Media Banner (plain) | |
| --- | --- |
| picture | H2 `Unlimited everything, no hidden fees` / paragraph |
| H2 `Our network covers 99% of the population` / paragraph / link `Learn more` | picture |

`background-image` (home internet bundle; price and list are content, not code):

| Columns Media Banner (background-image) | | |
| --- | --- | --- |
| 1-3 backdrop pictures (desktop, tablet, mobile) | `Starting at just` / `**$55**/mo` / `for home internet and unlimited mobile data` | H3 `Unlimited:` / list `Home internet`, `Talk & text`, `Mobile data<sup>1</sup>`, `Mobile hotspot<sup>2</sup>` |

## Behaviour and fallbacks

- Empty cells are removed. A cell with only pictures is the image column, in either position.
- A paragraph of only links is the CTA (rendered as buttons). A banner without a CTA or without an image still renders.
- Extra rows render as extra banners.

## Universal Editor fields

N/A (Document Authoring project)
