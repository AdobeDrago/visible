# cards-illustrated

Custom **cards** block. Purpose: Centered feature tiles: illustration above a short heading.

## Authoring (Document Authoring)

Model: `standalone`

Single block table. Content: One row per tile. Cells: illustration picture | text (heading with optional footnote superscripts, optional paragraph). A single cell with the picture first is also accepted.

## Supported variations

No variations.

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
