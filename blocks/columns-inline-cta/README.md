# columns-inline-cta

Custom **columns** block. Purpose: One-line strip with a heading (optionally preceded by a logo) on the left and CTA button(s) on the right.

## Authoring (Document Authoring)

Model: `standalone`

Single block table. Content: One row with two cells: heading cell (optional logo picture, heading) | action cell (CTA link(s)). A single cell with trailing link-only paragraphs is also split into heading and action.

## Supported variations

No variations.

## Example

| Columns Inline CTA | |
| --- | --- |
| optional logo picture / H2 `Visible, now available at Best Buy` | link `Learn more` |

## Behaviour and fallbacks

- A column that holds only links (no heading or picture) is the action column, in either position.
- Empty cells are removed. With a single cell, trailing link-only paragraphs are split off into the action column.
- Each logo picture sits in its own element before the heading.
- Put dark backgrounds on the section style (e.g. `dark-blue`), not on the block.

## Universal Editor fields

N/A (Document Authoring project)
