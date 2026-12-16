/**
 * Option `app-qr`: each cell is one app store item
 * (label, QR code picture, store badge link).
 * - A picture that is not inside a link is the QR code (first one wins).
 * - The store badge is a picture inside a link, or the next unlinked picture,
 *   which is moved into the first link of the cell.
 * QR codes show from 900px, badge links below 900px (see columns.css).
 * @param {Element} block the columns block
 */
function decorateAppQr(block) {
  [...block.children].forEach((row) => {
    [...row.children].forEach((cell) => {
      cell.classList.add('columns-app-qr-item');
      cell.classList.remove('columns-img-col');
      const pictures = [...cell.querySelectorAll('picture')];
      const unlinked = pictures.filter((pic) => !pic.closest('a'));
      let badge = pictures.find((pic) => pic.closest('a'));
      const qr = unlinked.shift();
      const link = cell.querySelector('a[href]');

      if (!badge && unlinked.length && link) {
        [badge] = unlinked;
        const badgeParagraph = badge.closest('p');
        const img = badge.querySelector('img');
        const text = link.textContent.trim();
        if (/^https?:\/\//i.test(text) && img?.alt) {
          // bare URL as link text: drop it, the badge alt text names the link
          link.textContent = '';
        } else if (text) {
          // link text names the link; hide it visually and mark the badge decorative
          const label = document.createElement('span');
          label.className = 'columns-app-qr-label';
          label.append(...link.childNodes);
          link.append(label);
          if (img) img.alt = '';
        }
        link.prepend(badge);
        if (badgeParagraph && !badgeParagraph.textContent.trim() && !badgeParagraph.querySelector('picture, a')) {
          badgeParagraph.remove();
        }
      }

      if (qr) {
        const wrapper = qr.closest('p') || qr;
        wrapper.classList.add('columns-app-qr-code');
      }
      const badgeLink = badge?.closest('a') || link;
      if (badgeLink) {
        // a store badge is an image link, not a pill button
        badgeLink.classList.remove('button', 'primary', 'secondary', 'accent');
        const wrapper = badgeLink.closest('p') || badgeLink;
        wrapper.classList.remove('button-container', 'button-wrapper');
        wrapper.classList.add('columns-app-qr-badge');
      }
    });
  });
}

const BLOCK_LEVEL = 'h1, h2, h3, h4, h5, h6, p, ol, ul, div, table, blockquote, pre';

/**
 * Repair a cell that aem.js wrapTextNodes wrapped into one paragraph: when a cell starts with a
 * bare picture (scripts.js unwraps Dynamic Media image paragraphs) followed by headings or
 * lists, everything ends up inside a single <p>. Give the inline content (picture, text)
 * its own paragraphs again and lift the block-level elements out.
 * @param {Element} col a columns cell
 */
function unwrapOverwrappedCell(col) {
  const only = col.children.length === 1 ? col.firstElementChild : null;
  if (only?.tagName !== 'P' || ![...only.children].some((el) => el.matches(BLOCK_LEVEL))) return;
  const parts = [];
  let inline = null;
  [...only.childNodes].forEach((node) => {
    if (node.nodeType === Node.ELEMENT_NODE && node.matches(BLOCK_LEVEL)) {
      parts.push(node);
      inline = null;
      return;
    }
    if (!inline && node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) return;
    if (!inline) {
      inline = document.createElement('p');
      parts.push(inline);
    }
    inline.append(node);
  });
  only.replaceWith(...parts);
}

export default function decorate(block) {
  const cols = [...block.firstElementChild.children];
  block.classList.add(`columns-${cols.length}-cols`);

  [...block.children].forEach((row) => [...row.children].forEach(unwrapOverwrappedCell));

  // setup image columns
  [...block.children].forEach((row) => {
    [...row.children].forEach((col) => {
      const pic = col.querySelector('picture');
      if (pic) {
        const picWrapper = pic.closest('div');
        if (picWrapper && picWrapper.children.length === 1) {
          // picture is only content in column
          picWrapper.classList.add('columns-img-col');
        }
      }
    });
  });

  if (block.classList.contains('app-qr')) decorateAppQr(block);
}
