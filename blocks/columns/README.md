# columns

Library **columns** block. Purpose: side-by-side columns that stack on mobile (side by side from 900px). A cell that holds only a picture is treated as an image column.

## Authoring (Document Authoring)

Model: `standalone`

Single block table. One row per column set; one cell per column. The block gets a `columns-<n>-cols` class from the number of cells in row 1.

## Options

Add the option to the block name, e.g. `Columns (app-qr)`.

| Option | Effect |
| --- | --- |
| *(none)* | Plain columns. On Visible pages (Template: visible) two content shapes get the Visible look: **media steps** (each cell: picture, heading, numbered list; stacked cards below 768px, picture beside text 768-1023px, two columns from 1024px) and **text columns** (each cell: heading and copy; stacked below 768px, side by side from 768px). |
| `app-qr` | "Download the app" pair: each cell is one app store. From 769px the labelled **QR codes** show (for scanning with a phone); up to 768px a row of **store badge links** shows instead (tap to open the store; labels stay available to screen readers). Cells stay side by side and left aligned at all widths. |

### App store cell structure (`app-qr`)

Each on its own line, in this order:

1. Heading label, e.g. `### iOS`.
2. QR code picture (not linked). Alt text e.g. `QR code to download the Visible app for iOS`.
3. Store badge picture (not linked), e.g. the App Store badge.
4. Store link, e.g. `[Download on the App Store](https://apps.apple.com/...)`.

The badge is moved into the link. With a text link the text becomes the link's accessible name (visually hidden) and the badge is marked decorative; with a bare URL as link text the badge alt text names the link. A badge picture that is already linked is used as is.

### Example (visible.com Visible Fiber setup)

| Columns (app-qr) | |
| --- | --- |
| ### iOS / QR picture / App Store badge picture / [Download on the App Store](https://apps.apple.com/...) | ### Android / QR picture / Google Play badge picture / [Get it on Google Play](https://play.google.com/...) |

(`/` marks a new line inside the cell.) Put the section heading and an intro sentence that works for both widths (e.g. "Scan the QR code or use the links below to download or open the app.") above the block as default content.

## Behaviour and fallbacks

- A cell without a QR picture shows only the badge link (up to 768px; nothing from 769px), so always author the QR.
- Store links are never turned into pill buttons inside `app-qr`.
- A cell whose picture, heading and list were merged into one paragraph during page decoration is split back into separate elements before styling.
- Unknown option names are ignored.

## Universal Editor fields

N/A (Document Authoring project)
