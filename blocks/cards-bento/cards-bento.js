// eslint-disable-next-line import/no-cycle
import { createOptimizedPicture } from '../../scripts/scripts.js';

/*
 * Cards Bento
 * Rounded promo tiles laid out in a bento grid. One row per card.
 * Cells: image cell (one or more pictures) and text cell (eyebrow, heading,
 * text, CTA links). Authored cell order is kept, so a card can show the image
 * above or below its text. Multiple pictures in one image cell are responsive
 * alternatives in the order desktop, tablet, mobile (two = desktop, mobile).
 *
 * Card colours are block options: `white` (default), `navy`, `black`,
 * `lavender`, `dark-blue`, `blue`. One colour applies to every card; several apply to the cards
 * in order (the last one repeats), e.g. `Cards Bento (black, white)`.
 */

const THEMES = ['white', 'navy', 'black', 'lavender', 'dark-blue', 'blue'];
const DARK_THEMES = ['navy', 'black', 'dark-blue', 'blue'];

function isImageCell(cell) {
  return !!cell.querySelector('picture, img') && !cell.textContent.trim();
}

function deviceSlots(count) {
  if (count >= 3) return ['desktop', 'tablet', 'mobile'];
  if (count === 2) return ['desktop', 'mobile'];
  return ['all'];
}

function decorateText(cell) {
  const heading = cell.querySelector('h1, h2, h3, h4, h5, h6');
  if (heading) {
    let prev = heading.previousElementSibling;
    while (prev) {
      if (prev.tagName === 'P' && !prev.querySelector('picture')) prev.classList.add('cards-bento-eyebrow');
      prev = prev.previousElementSibling;
    }
  }
  cell.querySelectorAll(':scope > p').forEach((p) => {
    const links = [...p.querySelectorAll('a')];
    if (!links.length) return;
    const squash = (s) => s.replace(/\s+/g, '');
    const linkText = links.reduce((acc, a) => acc + a.textContent, '');
    if (squash(p.textContent) !== squash(linkText)) return;
    p.classList.add('cards-bento-cta');
    // CTAs are pill buttons; keep any button style the author already set
    links.forEach((a) => {
      if (!a.classList.contains('button')) a.classList.add('button', 'primary');
    });
  });
  // a plain text paragraph right after a CTA (blog teaser date) sits beside it from 768px
  cell.querySelectorAll(':scope > p.cards-bento-cta').forEach((cta) => {
    const note = cta.nextElementSibling;
    if (note?.tagName !== 'P' || note.querySelector('a, picture') || !note.textContent.trim()) return;
    const row = document.createElement('div');
    row.className = 'cards-bento-cta-row';
    cta.before(row);
    note.classList.add('cards-bento-cta-note');
    row.append(cta, note);
  });
}

function cardThemes(block) {
  return [...block.classList].filter((c) => THEMES.includes(c));
}

/*
 * Scene7 image presets ($TF-…-Image-Preset$) fix the output height, so an
 * added `wid=` crops (750) or pads (2000) the rendition instead of scaling it.
 * Drop `wid` on preset URLs so the preset size and aspect ratio are kept.
 */
function keepScene7PresetSize(url) {
  if (!url || !url.includes('/is/image/') || !/\$[^$]+\$/.test(url)) return url;
  return url.replace(/([?&])wid=\d+(&|$)/, (m, pre, post) => (post ? pre : '')).replace(/[?&]$/, '');
}

function fixScene7Presets(root) {
  root.querySelectorAll('picture source[srcset]').forEach((source) => {
    source.srcset = keepScene7PresetSize(source.getAttribute('srcset'));
  });
  root.querySelectorAll('picture img[src]').forEach((img) => {
    const fixed = keepScene7PresetSize(img.getAttribute('src'));
    if (fixed !== img.getAttribute('src')) img.src = fixed;
  });
}

export default function decorate(block) {
  const themes = cardThemes(block);
  const ul = document.createElement('ul');
  [...block.children].forEach((row) => {
    const li = document.createElement('li');
    li.className = 'cards-bento-card';
    const cells = [...row.children].filter((c) => c.children.length || c.textContent.trim());
    cells.forEach((cell) => {
      if (isImageCell(cell)) {
        cell.className = 'cards-bento-card-image';
        const media = [...cell.querySelectorAll('picture')];
        const slots = deviceSlots(media.length);
        media.forEach((pic, i) => {
          if (slots[i]) pic.classList.add(`cards-bento-image-${slots[i]}`);
          else pic.remove();
        });
      } else {
        cell.className = 'cards-bento-card-body';
        decorateText(cell);
      }
      li.append(cell);
    });

    const first = li.firstElementChild;
    const last = li.lastElementChild;
    if (first?.classList.contains('cards-bento-card-image') && li.children.length > 1) {
      li.classList.add('cards-bento-image-first');
    } else if (last?.classList.contains('cards-bento-card-image') && li.children.length > 1) {
      li.classList.add('cards-bento-image-last');
    }
    if (!li.querySelector('.cards-bento-card-image')) li.classList.add('cards-bento-no-image');

    if (li.children.length) {
      const index = ul.children.length;
      const theme = themes.length ? themes[Math.min(index, themes.length - 1)] : 'white';
      li.classList.add(`cards-bento-${theme}`);
      if (DARK_THEMES.includes(theme)) li.classList.add('cards-bento-dark');
      ul.append(li);
    }
  });

  ul.querySelectorAll('picture > img').forEach((img) => {
    const url = new URL(img.src, window.location.href);
    if (url.origin !== window.location.origin || /\.svg$/i.test(url.pathname)) return;
    const picture = img.closest('picture');
    const optimized = createOptimizedPicture(img.src, img.alt, false, [{ width: '750' }]);
    optimized.className = picture.className;
    picture.replaceWith(optimized);
  });

  fixScene7Presets(ul);
  ul.classList.add('cards-bento-list', `cards-bento-count-${ul.children.length}`);
  block.replaceChildren(ul);
}
