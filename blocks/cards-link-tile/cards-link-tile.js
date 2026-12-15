/*
 * Cards Link Tile
 * Clickable tiles, each a short title with a trailing arrow. One row per tile.
 * Cells: optional icon/image cell, text cell containing a link. The first link in
 * the row makes the whole tile clickable; rows without a link render as plain tiles.
 */

export default function decorate(block) {
  const ul = document.createElement('ul');
  [...block.children].forEach((row) => {
    const cells = [...row.children].filter((c) => c.children.length || c.textContent.trim());
    if (!cells.length) return;
    const li = document.createElement('li');
    li.className = 'cards-link-tile-card';

    const link = row.querySelector('a[href]');
    const tile = document.createElement(link ? 'a' : 'div');
    tile.className = 'cards-link-tile-link';
    if (link) {
      tile.setAttribute('href', link.getAttribute('href'));
      if (link.title) tile.title = link.title;
      if (link.target) tile.target = link.target;
    }

    cells.forEach((cell) => {
      if (cell.querySelector('picture, img, span.icon') && !cell.textContent.trim()) {
        cell.className = 'cards-link-tile-icon';
      } else {
        cell.className = 'cards-link-tile-body';
        cell.querySelectorAll('.button-container').forEach((p) => p.classList.remove('button-container'));
      }
      // unwrap nested anchors in every cell (a linked icon too): the tile itself is the link
      cell.querySelectorAll('a').forEach((a) => {
        a.replaceWith(...a.childNodes);
      });
      tile.append(cell);
    });

    // a tile with no visible text (icon only) still needs an accessible name
    if (link && !tile.textContent.trim() && !tile.querySelector('img[alt]:not([alt=""])')) {
      const name = link.getAttribute('aria-label') || link.title;
      if (name) tile.setAttribute('aria-label', name);
    }

    const arrow = document.createElement('span');
    arrow.className = 'cards-link-tile-arrow';
    arrow.setAttribute('aria-hidden', 'true');
    tile.append(arrow);

    li.append(tile);
    ul.append(li);
  });
  block.replaceChildren(ul);
}
