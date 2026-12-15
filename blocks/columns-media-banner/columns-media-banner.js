// eslint-disable-next-line import/no-cycle
import { createOptimizedPicture } from '../../scripts/scripts.js';

/*
 * Columns Media Banner
 * A single horizontal card: image column | text column (heading, text, CTA).
 * Image may be authored in either column; extra rows become extra banners.
 * Several pictures in the image cell are responsive alternatives in the order
 * desktop, tablet, mobile (two = desktop, mobile); only one shows per breakpoint.
 *
 * Colour scheme: `dark` (dark-blue promo card) or `light` (white bordered tile).
 * An authored variant wins; without one, a banner sharing its section with a
 * cards-bento grid takes the light bento-tile look, otherwise dark.
 */

function isImageCell(cell) {
  return !!cell.querySelector('picture, img') && !cell.textContent.trim();
}

function deviceSlots(count) {
  if (count >= 3) return ['desktop', 'tablet', 'mobile'];
  if (count === 2) return ['desktop', 'mobile'];
  return ['all'];
}

// Scene7 URLs carrying a `$preset$` already size the rendition; an extra `wid=`
// keeps the preset's height and pads or crops the image to the new width
// (e.g. a 654x654 preset with wid=750 comes back 750x654 with white bars).
const SCENE7_PRESET = /\/is\/image\/.*\$[^$]+\$/;

function dropPresetWidth(url) {
  if (!SCENE7_PRESET.test(url)) return url;
  return url.replace(/&wid=\d+/g, '');
}

function fixPresetRenditions(picture) {
  picture.querySelectorAll('source[srcset]').forEach((source) => {
    source.srcset = dropPresetWidth(source.getAttribute('srcset'));
  });
  const img = picture.querySelector('img');
  if (img?.getAttribute('src')) img.src = dropPresetWidth(img.getAttribute('src'));
}

function optimize(picture) {
  const img = picture.querySelector('img');
  if (!img) return picture;
  fixPresetRenditions(picture);
  const url = new URL(img.src, window.location.href);
  if (url.origin !== window.location.origin || /\.svg$/i.test(url.pathname)) return picture;
  const optimized = createOptimizedPicture(img.src, img.alt, false, [{ width: '750' }]);
  picture.replaceWith(optimized);
  return optimized;
}

function decorateImageCell(cell) {
  cell.className = 'columns-media-banner-img-col';
  const media = [...cell.querySelectorAll('picture')];
  const looseImgs = [...cell.querySelectorAll('img')].filter((img) => !img.closest('picture'));
  const items = [...media, ...looseImgs];
  const slots = deviceSlots(items.length);
  const kept = items.slice(0, slots.length).map((el, i) => {
    const pic = el.tagName === 'PICTURE' ? optimize(el) : el;
    pic.classList.add(`columns-media-banner-image-${slots[i]}`);
    return pic;
  });
  // drop the <p> wrappers and any surplus pictures: the cell holds only the kept media
  cell.replaceChildren(...kept);
}

function decorateTextCell(cell) {
  cell.className = 'columns-media-banner-text-col';
  cell.querySelectorAll('p').forEach((p) => {
    const links = [...p.querySelectorAll('a')];
    if (!links.length || p.querySelector('picture, img')) return;
    const linkText = links.reduce((acc, a) => acc + a.textContent, '');
    if (p.textContent.trim() !== linkText.trim()) return;
    p.classList.add('columns-media-banner-cta');
    links.forEach((a) => a.classList.add('button'));
  });
}

export default function decorate(block) {
  if (!block.classList.contains('dark') && !block.classList.contains('light')) {
    const inBentoSection = !!block.closest('.section')?.querySelector('.cards-bento');
    block.classList.add(inBentoSection ? 'light' : 'dark');
  }

  [...block.children].forEach((row) => {
    row.className = 'columns-media-banner-row';
    const cols = [...row.children].filter((c) => c.children.length || c.textContent.trim());
    [...row.children].filter((c) => !cols.includes(c)).forEach((c) => c.remove());
    row.classList.add(`columns-media-banner-${cols.length}-cols`);
    cols.forEach((col, i) => {
      if (isImageCell(col)) {
        decorateImageCell(col);
        if (cols.length > 1) row.classList.add(i === 0 ? 'columns-media-banner-img-first' : 'columns-media-banner-img-last');
      } else {
        decorateTextCell(col);
      }
    });
  });
}
