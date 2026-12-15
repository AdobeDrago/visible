# cards-bento

Custom **cards** block. Purpose: Rounded promo tiles in a bento grid (two per row from 768px, stacked on mobile).

## Authoring (Document Authoring)

Model: `standalone`

Single block table. One row per card. Cells:

- **Image cell**: one picture, or 2-3 pictures as responsive alternatives in the order desktop, tablet, mobile (two pictures = desktop, mobile). Only the matching one shows: mobile below 768px, tablet 768-1023px, desktop from 1024px.
- **Text cell**: optional eyebrow paragraph (any paragraph above the heading), heading, text, and a paragraph of CTA links. Every link in the CTA paragraph renders as a pill button.

Cell order sets where the image goes: put the image cell first for image-on-top, or the text cell first for image-on-bottom. A card without an image uses a single text cell.

## Options

Add the options to the block name, comma-separated, e.g. `Cards Bento (black, white, mobile-image-bottom)`.

### Card colour

| Option | Tile | Text and button |
| --- | --- | --- |
| `white` (default) | white | dark text, blue button |
| `navy` | navy `#05012f` | white text, white button with blue text |
| `black` | black, 20px radius | white text, cyan bold eyebrow, white button with a white border |
| `lavender` | lavender `#ebedf8` | dark text, blue button |

- One colour applies to every card: `Cards Bento (navy)`.
- Several colours apply to the cards in order, and the last one repeats: `Cards Bento (black, white)` makes card 1 black and card 2 white.

### Layout

- `centered`: centres the text and buttons in every card.
- `mobile-image-bottom`: below 1024px, cards that have their image first show it under the text instead (from 1024px the authored order is used again).

### Examples (visible.com home page)

| Block | Options | Card cell order |
| --- | --- | --- |
| Visible+ Pro / iPhone | `black, white, mobile-image-bottom` | card 1 text first (image bottom) |
| Google & Samsung / free trial | `navy` | image first |
| College sports / Back Market | `navy, white, centered` | card 1 text first (image bottom) |
| Trustpilot / app | `lavender, centered` | image first |

## Behaviour and fallbacks

- Empty rows and empty cells are skipped. A cell with only pictures is the image cell. Any other cell is text.
- More than three pictures in an image cell: the extras are dropped.
- The colour list maps to cards in order, and the last colour repeats. Unknown option names are ignored.

## Universal Editor fields

N/A (Document Authoring project)
