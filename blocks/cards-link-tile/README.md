# cards-link-tile

Custom **cards** block. Purpose: Compact clickable tiles, each a short title with a trailing arrow.

## Authoring (Document Authoring)

Model: `standalone`

Single block table. Content: One row per tile, one text cell containing a link (the link text is the tile title). An optional leading icon cell is supported. The whole tile becomes the link.

## Supported variations

No variations.

## Example

| Cards Link Tile |
| --- |
| link `Select a plan` → `/m/plans` |
| link `Bring a phone` → `/m/shop/bring-your-own-device` |

## Behaviour and fallbacks

- The first link in the row makes the whole tile clickable. Other links in the row are unwrapped, so links are never nested.
- A row without a link renders as a plain, non-clickable tile. Empty rows are skipped.
- An icon-only tile (no text) takes its accessible name from the link's title.

## Universal Editor fields

N/A (Document Authoring project)
