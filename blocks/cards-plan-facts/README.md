# cards-plan-facts

Custom **cards** block. Purpose: Per-plan FCC Broadband Facts items: plan heading, description and a bordered facts label of label/value rows.

## Authoring (Document Authoring)

Model: `standalone`

Single block table. Content: One row per plan. Two cells: intro (plan-name heading, short paragraph) | facts label (headings, paragraphs and lists; a paragraph or list item starting with bold text followed by more text becomes a label/value row). One cell is also accepted: the heading and the first paragraph after it form the intro and the rest is the label.

The block JS tags each label item by its structure (title, group, `:` sub-group, headline row, line item, indented row, detail, note, description, link, id) and adds a 1, 2 or 8px rule above an item following the FCC broadband label layout. Authors do not add divider markup.

## Supported variations

No variations.

## Example

| Cards Plan Facts | |
| --- | --- |
| H3 `Visible plan facts` / description | H4 `Broadband Facts` / **Visible** / **Visible Plan** / ... / **Monthly Price** $25 / ... / **Network Management** link `Read our Policy` / ... / `M0026739722VISBASE00020244` |

## Behaviour and fallbacks

- Empty rows are skipped. A row with an empty label cell renders the intro only. A single cell without a heading becomes all label.
- Links inside a label/value row get the row label added to their accessible name (`Read our Policy, Privacy`). The visible text is unchanged.

## Universal Editor fields

N/A (Document Authoring project)
