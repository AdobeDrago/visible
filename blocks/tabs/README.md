# tabs

Library **tabs** block. Purpose: accessible tab set following the WAI-ARIA tabs pattern (`tablist`/`tab`/`tabpanel` roles, `aria-selected`, Left/Right arrow keys, Home/End, only the active tab in the Tab order).

## Authoring (Document Authoring)

Model: `standalone`

Single block table. One row per tab:

- **Cell 1**: tab label (short text).
- **Other cells**: the panel content.

The first tab is selected on load. Use unique labels within a page (they build the element ids).

## Options

Add the option to the block name, e.g. `Tabs (steps)`.

| Option | Effect |
| --- | --- |
| *(none)* | Classic tabs with a bordered panel. On Visible pages (`Template: visible`) the tabs render as a centred pill toggle and panels have no border; a plain table in a panel is styled as a rate table (see below). |
| `steps` | Centred pill toggle and, per tab, a numbered list (`ol`) of step cards. Every cell after the label is **one step card**: cards stack on mobile, 2 per row from 768px, one row above 1024px. Each card is collapsible (`details`/`summary`): all open from 768px, only the first open on smaller screens. |

Pill colours follow the section: on light sections a brand-blue outline with a brand-blue selected pill (white label); in `navy`, `dark-blue`, `blue` or `blue-gradient` sections a white outline with a light-blue selected pill (navy label).

### Rate table (Visible, no option)

Author a normal table in the panel cell, followed by disclaimer paragraphs (centred):

- Header row: empty first cell, then plan names. Columns 2-4 get brand blue, dark blue and navy.
- Body rows: first cell is the row label (bold; if it contains bold text, only that part is bold). Price cells: amount, optional `~~list price~~` (strike-through, small), and a unit such as `$30/mo` or `$300/yr` (the `/mo` part is set small automatically).
- Last row is the totals row, in the plan colours.

### Step card structure (`steps`)

Inside each card cell:

1. Optional label paragraph, e.g. `Step 1:` (any paragraphs before the heading).
2. Heading (H3 recommended): the step title. Label + title form the collapsible header.
3. Text: paragraphs, links (the collapsible body).

A cell without a heading renders as a plain, non-collapsible card.

### Example (visible.com home internet)

| Tabs (steps) | | | | |
| --- | --- | --- | --- | --- |
| New customer | Step 1: / ### Check availability / Enter your home address into the [availability checker](#address-input) above ... | Step 2: / ### Select a plan / ... | Step 3: / ### Complete checkout / ... | Step 4: / ### Activate your service / ... |
| Existing customer | Step 1: / ### Check availability / ... | Step 2: / ### Sign in / [Sign in](https://www.visible.com/sign-in) ... | Step 3: / ### Check out / ... | Step 4: / ### Activate your service / ... |

(`/` marks a new paragraph inside the cell.) Put the section heading above the block as default content.

## Behaviour and fallbacks

- Empty step cells are skipped.
- Animations are turned off for users who prefer reduced motion (`steps`).
- For plan/price cards use `tabs-plan-pricing`; `steps` has no price or CTA slots.
- Unknown option names are ignored.

## Universal Editor fields

N/A (Document Authoring project)
