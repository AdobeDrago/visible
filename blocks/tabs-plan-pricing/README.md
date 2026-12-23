# tabs-plan-pricing

Custom **tabs** block. Purpose: Segmented toggle (Pay monthly / Pay annually) switching panels that each hold a row of plan cards.

## Authoring (Document Authoring)

Model: `standalone`

Single block table. Content: One row per tab. Cell 1: tab label. Cells 2..n: one plan card per cell (optional badge paragraph, plan-name heading, price and period, promo text, links, Select CTA, then a feature list; an icon at the start of a list item becomes its feature icon). A single content cell is split into cards at each h2-h4 heading.

## Options

Add the option to the block name, e.g. `Tabs Plan Pricing (grouped-features)`.

### Default tab

Add `default-tab-2` to open the second tab on every page load. Number the tabs from 1 in display order, skipping rows with blank labels. Use `default-tab-3` for the third tab, and so on.

With **Pay monthly** first and **Pay annually** second, use these block names in Document Authoring.

| Page | Block name | Opens on |
| --- | --- | --- |
| `/m/plans` | `Tabs Plan Pricing (grouped-features)` | Pay monthly |
| `/m/plans/annual` | `Tabs Plan Pricing (grouped-features, default-tab-2)` | Pay annually |

Keep the pricing rows in the same order and preview the edited document. A missing, invalid, out-of-range or conflicting default selects the first tab.

### `grouped-features`

Feature lists grouped under a subheading, optionally with a small icon (visible.com /m/plans: Network, Mobile Hotspot, International, Perks).

- After the Select CTA, each **h4-h6 subheading** starts a feature group; the list(s) after it belong to that group. The first subheading starts the feature area, so it never ends up in the card header.
- Group icon: put the icon picture at the start of the subheading, or in its own paragraph directly above it. Leave the icon alt text empty when the subheading already says the same thing.
- Content before the first subheading that is a list is still a feature list (no group title).
- With this option, a single content cell is split into cards at h2-h3 only (h4-h6 are group titles), so author plan names as h2 or h3.

| Tabs Plan Pricing (grouped-features) | |
| --- | --- |
| Pay annually | `Ultimate experience` / H3 `Visible+ Pro` / **$225**/yr ~~$450/yr~~ / `Taxes and fees included` / `Switch & get 50% off ...` / link `Full details` / link `Select plan` / icon + H4 `Network` / list / icon + H4 `Mobile Hotspot` / list |

Without the option the card is unchanged: the first list starts the features, and any heading before it stays in the header.

## Example

| Tabs Plan Pricing | | | |
| --- | --- | --- | --- |
| Pay monthly | `Most popular` / H3 `Visible` / **$19**/mo / `Taxes and fees included` / `For 1 year with code HOLIDAYHACK` / link `Full details` / link `Select this plan` / feature list | (Visible+ card) | (Visible+ Pro card) |
| Pay annually | (cards) | (cards) | (cards) |

## Card parts

- Paragraph(s) above the heading: badge.
- After the heading: the first paragraph with bold text is the price (bold amount, then the period; a regular price can follow as strikethrough text, e.g. **$225**/yr ~~$450/yr~~, and is announced as "Regular price" to screen readers), the next text paragraphs are notes, and with two or more notes the last is the promo pill.
- Link-only paragraphs: the last is the Select button, and earlier ones are plain links (e.g. `Full details`).
- Text paragraphs after the Select button are its small print (e.g. `Next step: Verify phone compatibility`).
- The first list and everything after it are the features. An icon at the start of a list item becomes its feature icon.

## Single tab (one row)

A block with only one row renders no toggle (the label cell is still required, but is not shown). With one card in that row the card becomes a wide price banner, as on visible.com fiber plan pages: plan-name heading above the banner, price and notes on the left, Select button and its small print on the right (stacked on mobile). In the banner the bold text is the offer price and a struck-through regular price shows on its own line above it:

| Tabs Plan Pricing | |
| --- | --- |
| Visible One | H2 `Visible One plan` / **$50/mo intro rate** for 300 Mbps fiber home internet + mobile line ~~$55/mo~~ / `Intro rate requires upfront payment ...` / link `Choose Visible One plan` / `Next step: Verify phone compatibility (eSIM required)` |

## Behaviour and accessibility

- WAI-ARIA tabs use `tablist` / `tab` / `tabpanel`, a roving tabindex, and the Left, Right, Home and End keys. A single row renders plain content without tab roles.
- Rows whose first cell (label) is empty are dropped. A block without any labels renders nothing. Empty content cells are ignored.
- CTA links get the plan name added to their accessible name (`Select this plan, Visible`). The visible text is unchanged.

## Universal Editor fields

N/A (Document Authoring project)
