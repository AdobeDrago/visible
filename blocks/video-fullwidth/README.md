# video-fullwidth

Custom **video** block. Purpose: Full container-width video player with controls and an optional poster image.

## Authoring (Document Authoring)

Model: `standalone`

Single block table. Content: One row, one cell: link to the video (MP4, YouTube or Vimeo) and an optional poster picture. Option autoplay plays muted and looping.

## Supported variations

| Variation | Option class |
| --- | --- |
| Autoplay (muted, looping) | `autoplay` |

## Example

| Video Fullwidth |
| --- |
| poster picture (or poster image link) / link `https://s7d1.scene7.com/is/content/tracfone/visible_maze_final_webmix_yt_16x9_30s_v13` |

## Behaviour and fallbacks

- The video is the first link that is not an image (Scene7 `/is/image/`, `.jpg`, `.png`, `.webp`, `.avif`, `.gif`) or a `.vtt` file. A `.vtt` link adds a captions track.
- The poster is the first picture, or an image link when it was not turned into a picture. The player's accessible name comes from the poster alt text (or the link title).
- File videos (MP4/WebM, Scene7) render as a native player with controls. YouTube/Vimeo links with a poster show a click-to-play button. Without a poster they load once scrolled into view.
- `autoplay` plays muted and looping with native controls kept. It is skipped under `prefers-reduced-motion`.
- Without a video link the block is left as authored.

## Universal Editor fields

N/A (Document Authoring project)
