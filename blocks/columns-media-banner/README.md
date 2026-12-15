# columns-media-banner

Custom **columns** block. Purpose: Single rounded horizontal card with an image column and a text column (heading, text, CTA).

## Authoring (Document Authoring)

Model: `standalone`

Single block table. Content: One row with two cells: image cell | text cell (heading, paragraph, optional CTA link). The image may be authored in either cell; extra rows render as extra banners.

## Supported variations

- `dark`: dark-blue (#0c0172) promo card, white copy, white pill CTA; image above copy on mobile.
- `light`: white bordered bento tile, ink copy; copy above image on mobile, image anchored to the card bottom.

Without a variant, a banner that shares its section with a `cards-bento` block renders `light`; otherwise `dark`.

## Responsive images

The image cell may hold up to three pictures in the order desktop, tablet, mobile (two = desktop, mobile).
Only one shows: mobile below 768px, tablet 768-1023px, desktop from 1024px.

## Example

| Columns Media Banner |
| --- | --- |
| 1-3 pictures (desktop, tablet, mobile) | H2 `Home internet & mobile starting at $55/mo` / paragraph / link `Get Started` |

## Behaviour and fallbacks

- Empty cells are removed. A cell with only pictures is the image column, in either position.
- A paragraph of only links is the CTA (rendered as buttons). A banner without a CTA or without an image still renders.
- Extra rows render as extra banners.

## Universal Editor fields

N/A (Document Authoring project)
