// eslint-disable-next-line import/no-cycle
import { createOptimizedPicture } from '../../scripts/scripts.js';

/**
 * Option `product`: marks the text parts of a device tile so CSS can style them without
 * sibling selectors (DA quick-edit safe). Text before the heading: badge(s), then brand
 * (the last one); after it: link-only paragraphs = secondary links, the last text
 * paragraph = price, other text = financing. The heading link becomes the tile link.
 * @param {Element} body The text cell
 */
function decorateProductBody(body) {
  const heading = body.querySelector('h1, h2, h3, h4, h5, h6');
  if (!heading) return;
  const before = [];
  const after = [];
  let seen = false;
  [...body.children].forEach((el) => {
    if (el === heading) seen = true;
    else if (el.tagName === 'P') (seen ? after : before).push(el);
  });
  before.forEach((p, i) => p.classList.add(i === before.length - 1 ? 'cards-product-brand' : 'cards-product-badge'));
  const isLinkOnly = (p) => {
    const links = p.querySelectorAll('a');
    return links.length && [...links].reduce((t, a) => t + a.textContent, '').trim() === p.textContent.trim();
  };
  const text = after.filter((p) => !isLinkOnly(p));
  after.filter(isLinkOnly).forEach((p) => p.classList.add('cards-product-link'));
  text.forEach((p, i) => p.classList.add(i === text.length - 1 ? 'cards-product-price' : 'cards-product-finance'));
  heading.classList.add('cards-product-name');
}

export default function decorate(block) {
  /* change to ul, li */
  const ul = document.createElement('ul');
  // class (not `.cards > ul`) so CSS still matches when the DA editor wraps the list
  ul.className = 'cards-list';
  [...block.children].forEach((row) => {
    const li = document.createElement('li');
    while (row.firstElementChild) li.append(row.firstElementChild);
    [...li.children].forEach((div) => {
      if (div.children.length === 1 && div.querySelector('picture')) div.className = 'cards-card-image';
      else div.className = 'cards-card-body';
    });
    ul.append(li);
  });
  ul.querySelectorAll('picture > img').forEach((img) => {
    const url = new URL(img.src, window.location.href);
    // Dynamic Media (Scene7 / AEM delivery) URLs go to the DM-aware renderer
    const isDynamicMedia = url.pathname.startsWith('/is/image/') || url.hostname.endsWith('.adobeaemcloud.com');
    if ((url.origin !== window.location.origin && !isDynamicMedia) || /\.svg$/i.test(url.pathname)) return;
    img.closest('picture').replaceWith(createOptimizedPicture(img.src, img.alt, false, [{ width: '750' }]));
  });
  if (block.classList.contains('product')) {
    ul.querySelectorAll('.cards-card-body').forEach(decorateProductBody);
    // tiles are <= 290px wide; Scene7 pads product shots asked for at 2000px (2000x1000 canvas)
    ul.querySelectorAll('picture source[srcset*="wid=2000"]').forEach((source) => {
      source.srcset = source.srcset.replace('wid=2000', 'wid=750');
    });
  }
  block.replaceChildren(ul);
}
