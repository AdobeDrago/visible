/**
 * Fetches the footer fragment. Metadata-independent dual fetch:
 * /content/footer.plain.html (local preview) first, then /footer.plain.html (DA/EDS).
 * @returns {Promise<{html: string, base: string}|null>}
 */
async function fetchFooter() {
  let resp = await fetch('/content/footer.plain.html');
  if (!resp.ok) resp = await fetch('/footer.plain.html');
  if (!resp.ok) return null;
  return { html: await resp.text(), base: resp.url };
}

/**
 * Resolves relative image sources against the fragment URL.
 * @param {Element} root fragment root
 * @param {string} base fragment URL
 */
function resolveMedia(root, base) {
  root.querySelectorAll('img[src]').forEach((img) => {
    const src = img.getAttribute('src');
    if (src && !/^(https?:|data:|\/)/.test(src)) img.src = new URL(src, base).href;
  });
}

/**
 * Opens every link in a container in a new tab, as on the source footer.
 * @param {Element} root container
 */
function openInNewTab(root) {
  root.querySelectorAll('a[href]').forEach((a) => {
    a.target = '_blank';
    a.rel = 'noopener';
    const label = a.textContent.trim() || a.querySelector('img')?.getAttribute('alt') || '';
    if (label) a.setAttribute('aria-label', `${label}, opens in a new tab`);
  });
}

/**
 * Builds the sidebar (heading, social icon list, badge) from the first section.
 * @param {Element} section fragment section
 * @returns {Element}
 */
function buildSidebar(section) {
  const sidebar = document.createElement('div');
  sidebar.className = 'footer-sidebar';
  if (!section) return sidebar;
  const heading = section.querySelector('h1, h2, h3, h4');
  if (heading) heading.classList.add('footer-label');
  const list = section.querySelector('ul');
  if (list) list.className = 'footer-social';
  section.querySelectorAll(':scope > p').forEach((p) => p.classList.add('footer-badge'));
  openInNewTab(section);
  sidebar.append(...section.childNodes);
  return sidebar;
}

/**
 * Builds the link columns. Each top-level list item is one column holding
 * one or more groups: a bold title paragraph followed by a link list.
 * @param {Element} section fragment section
 * @returns {Element}
 */
function buildColumns(section) {
  const nav = document.createElement('nav');
  nav.className = 'footer-links';
  nav.setAttribute('aria-label', 'Footer');
  const columns = document.createElement('ul');
  columns.className = 'footer-columns';
  const items = section ? [...section.querySelectorAll(':scope > ul > li')] : [];
  items.forEach((li) => {
    const column = document.createElement('li');
    column.className = 'footer-column';
    [...li.children].forEach((child) => {
      if (child.tagName === 'UL') {
        child.className = 'footer-group-list';
      } else {
        child.classList.add('footer-group-title');
      }
      column.append(child);
    });
    columns.append(column);
  });
  nav.append(columns);
  return nav;
}

/**
 * Builds the legal links row from a flat link list.
 * @param {Element} section fragment section
 * @returns {Element}
 */
function buildLegal(section) {
  const legal = document.createElement('div');
  legal.className = 'footer-legal';
  const list = section?.querySelector('ul');
  if (list) {
    list.className = 'footer-legal-list';
    openInNewTab(list);
    legal.append(list);
  }
  return legal;
}

/**
 * Builds the bottom brand bar (logo + copyright).
 * @param {Element} section fragment section
 * @returns {Element}
 */
function buildBar(section) {
  const bar = document.createElement('div');
  bar.className = 'footer-bar';
  if (!section) return bar;
  section.querySelectorAll(':scope > p').forEach((p) => {
    p.classList.add(p.querySelector('img') ? 'footer-bar-logo' : 'footer-copyright');
  });
  const logoLink = section.querySelector('.footer-bar-logo a');
  if (logoLink && !logoLink.getAttribute('aria-label')) {
    const alt = logoLink.querySelector('img')?.getAttribute('alt');
    if (alt) logoLink.setAttribute('aria-label', alt);
  }
  bar.append(...section.childNodes);
  return bar;
}

/**
 * loads and decorates the footer
 * @param {Element} block The footer block element
 */
export default async function decorate(block) {
  const fetched = await fetchFooter();
  block.textContent = '';
  if (!fetched) return;

  // parse in an inert document so no image is requested before its URL is resolved
  const parsed = new DOMParser().parseFromString(fetched.html, 'text/html');
  resolveMedia(parsed.body, fetched.base);
  // the footer is far below the fold: lazy-load its images
  parsed.body.querySelectorAll('img').forEach((img) => { img.loading = 'lazy'; });
  const fragment = document.createElement('div');
  fragment.append(...document.adoptNode(parsed.body).childNodes);
  const parts = [...fragment.children].filter((c) => c.tagName === 'DIV');

  // sections: sidebar (heading + icons), link columns (nested lists),
  // legal (flat link list), brand bar (last section)
  const columnsSection = parts.find((p) => p.querySelector(':scope > ul > li > ul'));
  const barSection = parts.length > 1 ? parts[parts.length - 1] : null;
  const sidebarSection = parts.find((p) => p !== columnsSection && p !== barSection && p.querySelector('h1, h2, h3, h4'));
  const legalSection = parts.find((p) => ![columnsSection, barSection, sidebarSection].includes(p));

  const main = document.createElement('div');
  main.className = 'footer-main';
  const right = document.createElement('div');
  right.className = 'footer-right';
  right.append(buildColumns(columnsSection), buildLegal(legalSection));
  main.append(buildSidebar(sidebarSection), right);

  block.append(main, buildBar(barSection));
}
