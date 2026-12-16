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
 *
 * Option `plain`: no card fill, border or radius (copy inherits the section
 * colours); the image side follows the authored cell order. No dark/light default.
 * Option `background-image`: the image cell is drawn as the row backdrop
 * (decorative) and the text cells sit side by side on top of it; the first of
 * two or more text cells is the centred highlight (e.g. a bold price figure).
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

function optimize(picture, breakpoints = [{ width: '750' }]) {
  const img = picture.querySelector('img');
  if (!img) return picture;
  fixPresetRenditions(picture);
  const url = new URL(img.src, window.location.href);
  if (url.origin !== window.location.origin || /\.svg$/i.test(url.pathname)) return picture;
  const optimized = createOptimizedPicture(img.src, img.alt, false, breakpoints);
  picture.replaceWith(optimized);
  return optimized;
}

function decorateImageCell(cell, breakpoints = undefined) {
  cell.className = 'columns-media-banner-img-col';
  const media = [...cell.querySelectorAll('picture')];
  const looseImgs = [...cell.querySelectorAll('img')].filter((img) => !img.closest('picture'));
  const items = [...media, ...looseImgs];
  const slots = deviceSlots(items.length);
  const kept = items.slice(0, slots.length).map((el, i) => {
    const pic = el.tagName === 'PICTURE' ? optimize(el, breakpoints) : el;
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

// backdrops span the whole card, so they need a wider rendition than a column
const BACKGROUND_BREAKPOINTS = [{ media: '(min-width: 768px)', width: '2000' }, { width: '750' }];

function decorateBackgroundCell(cell) {
  decorateImageCell(cell, BACKGROUND_BREAKPOINTS);
  cell.className = 'columns-media-banner-bg';
  cell.setAttribute('aria-hidden', 'true');
  cell.querySelectorAll('img').forEach((img) => img.setAttribute('alt', ''));
}

export default function decorate(block) {
  const plain = block.classList.contains('plain');
  const backgroundImage = block.classList.contains('background-image');
  if (!plain && !block.classList.contains('dark') && !block.classList.contains('light')) {
    const inBentoSection = !!block.closest('.section')?.querySelector('.cards-bento');
    block.classList.add(inBentoSection ? 'light' : 'dark');
  }

  [...block.children].forEach((row) => {
    row.className = 'columns-media-banner-row';
    const cols = [...row.children].filter((c) => c.children.length || c.textContent.trim());
    [...row.children].filter((c) => !cols.includes(c)).forEach((c) => c.remove());
    row.classList.add(`columns-media-banner-${cols.length}-cols`);
    if (backgroundImage) {
      const bgCell = cols.find(isImageCell);
      const textCols = cols.filter((c) => c !== bgCell);
      if (bgCell && textCols.length) {
        decorateBackgroundCell(bgCell);
        row.prepend(bgCell);
        row.classList.add('columns-media-banner-has-bg');
        row.classList.replace(`columns-media-banner-${cols.length}-cols`, `columns-media-banner-${textCols.length}-cols`);
        textCols.forEach((col) => decorateTextCell(col));
        if (textCols.length > 1) textCols[0].classList.add('columns-media-banner-highlight');
        return;
      }
    }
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
