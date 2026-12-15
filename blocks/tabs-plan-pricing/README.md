# tabs-plan-pricing

Custom **tabs** block. Purpose: Segmented toggle (Pay monthly / Pay annually) switching panels that each hold a row of plan cards.

## Authoring (Document Authoring)

Model: `standalone`

Single block table. Content: One row per tab. Cell 1: tab label. Cells 2..n: one plan card per cell (optional badge paragraph, plan-name heading, price and period, promo text, links, Select CTA, then a feature list; an icon at the start of a list item becomes its feature icon). A single content cell is split into cards at each h2-h4 heading.

## Supported variations

No variations.

## Example

| Tabs Plan Pricing | | | |
| --- | --- | --- | --- |
| Pay monthly | `Most popular` / H3 `Visible` / **$19**/mo / `Taxes and fees included` / `For 1 year with code HOLIDAYHACK` / link `Full details` / link `Select this plan` / feature list | (Visible+ card) | (Visible+ Pro card) |
| Pay annually | (cards) | (cards) | (cards) |

## Card parts

- Paragraph(s) above the heading: badge.
- After the heading: the first paragraph with bold text is the price, the next text paragraphs are notes, and with two or more notes the last is the promo pill.
- Link-only paragraphs: the last is the Select button, and earlier ones are plain links (e.g. `Full details`).
- The first list and everything after it are the features. An icon at the start of a list item becomes its feature icon.

## Behaviour and accessibility

- WAI-ARIA tabs: `tablist` / `tab` / `tabpanel`, a roving tabindex, and Left/Right/Home/End arrow keys. The first tab is selected.
- Rows whose first cell (label) is empty are dropped. A block without any labels renders nothing. Empty content cells are ignored.
- CTA links get the plan name added to their accessible name (`Select this plan, Visible`). The visible text is unchanged.

## Universal Editor fields

N/A (Document Authoring project)
