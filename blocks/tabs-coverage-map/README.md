# tabs-coverage-map

Custom **tabs** block. Purpose: Pill toggle inside a card switching between coverage map images with a legend.

## Authoring (Document Authoring)

Model: `standalone`

Single block table. Content: One row per tab. Cell 1: tab label. Cell 2: panel content (map picture, optional "Coverage details" text paragraph followed by its tooltip paragraph, legend as a list; an icon at the start of a list item becomes its swatch).

The first text paragraph after the map is the "Coverage details" line; the paragraph right after it becomes its tooltip (an info button; opens on hover or keyboard focus, Escape closes it). Without an icon, the legend items get the source swatch colours by position: 1 = 5G Ultra Wideband (#c1f4ea), 2 = 5G + 4G LTE (brand blue), 3 = No coverage (20% black).

## Supported variations

No variations.

## Example

| Tabs Coverage Map | |
| --- | --- |
| Visible | map picture / `Coverage details` / tooltip paragraph / list: `5G Ultra Wideband`, `5G + 4G LTE`, `No coverage` |
| Visible+, Visible+ Pro | map picture / `Coverage details` / tooltip paragraph / legend list |

## Behaviour and accessibility

- WAI-ARIA tabs: `tablist` / `tab` / `tabpanel`, a roving tabindex, and Left/Right/Home/End arrow keys. A sliding pill marks the selected tab.
- The tooltip button is labelled `More about <details text>` and linked to the tooltip with `aria-describedby`.
- Rows with an empty label cell are dropped. A block without labels renders empty. Further cells in a row are appended to the same panel.
- A paragraph of only links in the panel is styled as a link line.

## Universal Editor fields

N/A (Document Authoring project)
