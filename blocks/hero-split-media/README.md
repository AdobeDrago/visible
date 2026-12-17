# hero-split-media

Custom **hero** block. Purpose: Full-bleed promotional hero split into a media half (looping video or image) and a text half with eyebrow, heading, body, CTA and optional small print.

## Authoring (Document Authoring)

Model: `standalone`

Single block table. Content: Row 1: media cell (picture(s) and/or video link(s) to .mp4/.webm or scene7 /is/content/; multiple items are responsive alternatives in the order desktop, tablet, mobile; a picture next to a video link is the poster). Row 2: content cell (optional eyebrow paragraph, heading, text, CTA link paragraph, optional small-print paragraphs after the CTA). One row with two cells (media | content) is also accepted.

## Options

Add the option to the block name, e.g. `Hero Split Media (background-image)`.

### `background-image`

A photo background behind both halves (visible.com /m/plans, /m/plans/base, bring-your-own-device, trade-in, about-us, home internet). The copy shows on the left and the foreground media on the right (stacked copy-first below 1024px).

- **Row 1 (background row)**: 1-3 background pictures only, in the order desktop, tablet, mobile (two = desktop, mobile; one = all sizes). They are decorative: alt text is cleared and they are hidden from screen readers.
- **Row 2**: the foreground media cell, as without the option (optional; leave it out for copy only).
- **Row 3**: the content cell, as without the option.

The banner renders as a rounded photo card at the page's content width (up to 1232px, 24px corners), not a full-bleed band. Navy fills the card behind the photo as a fallback, and a light navy scrim over the copy side keeps white text at WCAG AA contrast. The foreground media shows at its natural shape and sits on the card's bottom edge on desktop. Art wider than 16:9 is cropped from the right. If row 1 is not pictures only, the option is ignored and the block renders as without it.

A picture-only paragraph above the heading (for example a logo) is an eyebrow and shows 42px tall. In the CTA paragraph, a bold link is the primary (white) button and an italic link is the secondary (outline) button, e.g. `**[Check phone compatibility](…)** _[Shop new phones](…)_`.

| Hero Split Media (background-image) |
| --- |
| pictures `Plans_D_BG` (desktop), `Plans_M_BG` (mobile) |
| pictures `Plans_D_FG` (desktop), `Plans_T_FG` (tablet), `Plans_M_FG` (mobile) |
| H1 `The gift that keeps on giving` / paragraph / optional CTA link paragraph |

Tip: when the source uses the mobile background up to 1024px, author three background pictures (desktop, mobile, mobile).

## Example

| Hero Split Media |
| --- |
| link to `.../VS-HP-Unlimited-5G-Video-desktop`, `...-tablet`, `...-mobile` (or 1-3 pictures) |
| `Use code HOLIDAYHACK` (eyebrow) / H1 `Get Visible for $19/mo for 1yr` / paragraph / link `Pick a plan` / optional small print |

## Behaviour and fallbacks

- The media cell is the cell that holds only pictures and/or video links (`.mp4`, `.webm`, `.mov`, `.m4v` or Scene7 `/is/content/`). Video links win over pictures; a picture next to video links becomes the poster.
- 1 item = all breakpoints, 2 = desktop, mobile, 3 = desktop, tablet, mobile (mobile below 768px, tablet below 1024px). Extra items are dropped.
- The video is muted and looping, plays only while in view, and has a pause/play button. Under `prefers-reduced-motion` it does not autoplay.
- Paragraphs above the heading are eyebrows. A paragraph of only links is the CTA (links render as buttons). Text paragraphs after the CTA are small print.
- Without a media cell the content spans the full width. Empty cells are ignored, and extra content cells are merged into the content column.

## Universal Editor fields

N/A (Document Authoring project)
