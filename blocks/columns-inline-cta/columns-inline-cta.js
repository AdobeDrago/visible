/*
 * Columns Inline CTA
 * One horizontal strip: heading column (optional logo + heading) | action column (CTA link[s]).
 * A column that holds only links is treated as the action column.
 */

function isActionCol(col) {
  const links = [...col.querySelectorAll('a')];
  if (!links.length || col.querySelector('h1, h2, h3, h4, h5, h6, picture, img')) return false;
  const linkText = links.reduce((acc, a) => acc + a.textContent, '');
  return col.textContent.trim() === linkText.trim();
}

/**
 * Puts each logo picture in its own `p.columns-inline-cta-logo` before the heading.
 * When the cell starts with a picture, aem.js wrapTextNodes() wraps the whole cell
 * (picture + heading) in one <p>; that <p> must not become the logo, or the heading
 * is locked inside a non-shrinking flex item and overflows narrow viewports.
 */
function decorateLogos(col) {
  col.querySelectorAll('picture').forEach((pic) => {
    const link = pic.closest('a');
    const item = link && col.contains(link) && link.textContent.trim() === '' ? link : pic;
    const p = item.parentElement && item.parentElement.tagName === 'P' ? item.parentElement : null;

    if (p && p.children.length === 1 && !p.textContent.trim()) {
      p.classList.add('columns-inline-cta-logo');
      return;
    }

    const logo = document.createElement('p');
    logo.className = 'columns-inline-cta-logo';
    (p || item).before(logo);
    logo.append(item);

    if (!p) return;
    if (p.querySelector('h1, h2, h3, h4, h5, h6, p, ul, ol, div')) {
      // block-level content wrapped into a <p>: unwrap it
      p.replaceWith(...p.childNodes);
    } else if (!p.children.length && !p.textContent.trim()) {
      p.remove();
    }
  });
}

export default function decorate(block) {
  [...block.children].forEach((row) => {
    row.classList.add('columns-inline-cta-row');
    const cols = [...row.children].filter((c) => c.children.length || c.textContent.trim());
    [...row.children].forEach((c) => { if (!cols.includes(c)) c.remove(); });

    cols.forEach((col) => {
      if (isActionCol(col)) {
        col.classList.add('columns-inline-cta-action');
      } else {
        col.classList.add('columns-inline-cta-text');
        // a logo picture inside the text column sits inline before the heading
        decorateLogos(col);
      }
    });

    // single column fallback: split trailing link-only paragraphs into an action column
    if (cols.length === 1 && !cols[0].classList.contains('columns-inline-cta-action')) {
      const ctas = [...cols[0].querySelectorAll(':scope > p')].filter((p) => isActionCol(p));
      if (ctas.length) {
        const action = document.createElement('div');
        action.className = 'columns-inline-cta-action';
        action.append(...ctas);
        row.append(action);
      }
    }
  });
}
