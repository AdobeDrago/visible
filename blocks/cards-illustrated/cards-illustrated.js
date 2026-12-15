// eslint-disable-next-line import/no-cycle
import { createOptimizedPicture } from '../../scripts/scripts.js';

/*
 * Cards Illustrated
 * Feature tiles: illustration above a short heading (and optional text).
 * One row per tile; cells: illustration | text. A single cell holding both is also accepted.
 */

export default function decorate(block) {
  const ul = document.createElement('ul');
  [...block.children].forEach((row) => {
    const li = document.createElement('li');
    li.className = 'cards-illustrated-card';
    [...row.children].forEach((cell) => {
      if (!cell.children.length && !cell.textContent.trim()) return;
      if (cell.querySelector('picture, img') && !cell.textContent.trim()) {
        cell.className = 'cards-illustrated-card-image';
      } else {
        // a picture authored inside the text cell is lifted out as the illustration
        const pic = cell.querySelector('picture');
        if (pic && !li.querySelector('.cards-illustrated-card-image')) {
          const image = document.createElement('div');
          image.className = 'cards-illustrated-card-image';
          const holder = pic.closest('p');
          image.append(pic);
          if (holder && !holder.textContent.trim() && !holder.children.length) holder.remove();
          li.append(image);
        }
        cell.className = 'cards-illustrated-card-body';
      }
      li.append(cell);
    });
    if (li.children.length) ul.append(li);
  });

  ul.querySelectorAll('picture > img').forEach((img) => {
    const url = new URL(img.src, window.location.href);
    if (url.origin !== window.location.origin || /\.svg$/i.test(url.pathname)) return;
    img.closest('picture').replaceWith(createOptimizedPicture(img.src, img.alt, false, [{ width: '750' }]));
  });

  block.replaceChildren(ul);
}
