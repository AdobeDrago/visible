# hero-split-media

Custom **hero** block. Purpose: Full-bleed promotional hero split into a media half (looping video or image) and a text half with eyebrow, heading, body, CTA and optional small print.

## Authoring (Document Authoring)

Model: `standalone`

Single block table. Content: Row 1: media cell (picture(s) and/or video link(s) to .mp4/.webm or scene7 /is/content/; multiple items are responsive alternatives in the order desktop, tablet, mobile; a picture next to a video link is the poster). Row 2: content cell (optional eyebrow paragraph, heading, text, CTA link paragraph, optional small-print paragraphs after the CTA). One row with two cells (media | content) is also accepted.

## Supported variations

No variations.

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
