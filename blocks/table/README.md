# table

Library **table** block. Purpose: a real HTML table (`thead`/`tbody`, `th scope="col"` column headers) from a block table, horizontally scrollable on narrow screens.

## Authoring (Document Authoring)

Model: `standalone`

Single block table.

- **Row 1**: header cells, one per column (plain text or a heading).
- **Following rows**: one row per line, one cell per column. Keep one paragraph per cell for short comparison points.

## Options

Add options to the block name, comma-separated, e.g. `Table (comparison)`.

| Option | Effect |
| --- | --- |
| `no-header` | Row 1 is a normal row; no `thead`. |
| `striped` | Alternating row background. |
| `bordered` | Border around every cell. |
| `comparison` | "Us vs them" comparison (visible.com home internet): header cells on blue gradients with large white centred titles, our column light blue, the other column white with alternating light-grey rows, thin row dividers and outer border. Two equal columns (our offer first); full width on phones, max 890px centred from 768px. |

### Example (visible.com home internet)

| Table (comparison) | |
| --- | --- |
| ### Our home internet | ### Traditional cable providers |
| Permanent rate certainty | Bills that can nearly double when the promotion expires |
| Taxes and equipment included | Added equipment fees and regulatory add-ons |
| No credit check required | Mandatory history checks and contract traps |

Put the section heading and intro paragraph above the block as default content. Reusable comparisons go in a fragment (e.g. `/drafts/ema/m/fragments/home-internet/cable-comparison`).

## Behaviour and fallbacks

- `comparison` needs the header row (do not combine it with `no-header`).
- Header cells are `th scope="col"`; a heading inside a header cell is sized by the option, not by its level.
- Wider-than-screen tables scroll horizontally inside the block.
- Unknown option names are ignored.

## Universal Editor fields

N/A (Document Authoring project)
