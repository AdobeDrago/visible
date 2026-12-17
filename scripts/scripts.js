import {
  loadHeader,
  loadFooter,
  decorateIcons,
  decorateSections,
  decorateBlocks,
  decorateTemplateAndTheme,
  waitForFirstImage,
  loadSection,
  loadSections,
  loadCSS,
  buildBlock,
  createOptimizedPicture as aemCreateOptimizedPicture,
  readBlockConfig,
  getMetadata,
  toCamelCase,
  toClassName,
} from './aem.js';

if (window.trustedTypes && window.trustedTypes.createPolicy) {
  const innerTT = window.trustedTypes.createPolicy('tt-inner', {
    createHTML: (s) => s, // avoid stack overflow
  });

  window.trustedTypes.createPolicy('default', {
    createHTML: (input, type, sink) => {
      let processedInput = input;
      if (/srcdoc\s*=/i.test(processedInput)) {
        const doc = new DOMParser().parseFromString(innerTT.createHTML(processedInput), 'text/html');
        doc.querySelectorAll('iframe[srcdoc]').forEach((el) => el.removeAttribute('srcdoc'));
        processedInput = doc.body.innerHTML;
      }
      if (sink.includes('createContextualFragment') || sink.includes('Document write')) {
        const doc = new DOMParser().parseFromString(innerTT.createHTML(processedInput), 'text/html');
        doc.querySelectorAll('script').forEach((el) => el.remove());
        processedInput = doc.body.innerHTML;
      }
      return processedInput;
    },
    createScriptURL: (input) => input,
    createScript: (input) => input,
  });
}

// --- BEGIN DM/Scene7 auto-block v2 (excat-generated) ---

const DM_BREAKPOINTS = [
  { media: '(min-width: 600px)', width: 2000 }, // desktop
  { width: 750 }, // mobile / fallback (no media)
];

// ---- Canonical helpers (keep in sync with dm-scene7-helpers.js) ----
function detectDynamicMediaUrl(urlStr) {
  // Reject relative URLs up front — without this guard, the auto-block
  // scans every anchor in <main> and a normal site link like
  // `<a href="/is/image/foo">` would be classified as DM and replaced by
  // a <picture>. Keep byte-identical with dm-scene7-helpers.js.
  if (typeof urlStr !== 'string') return false;
  if (!/^(https?:\/\/|\/\/)/i.test(urlStr)) return false;
  let u;
  try { u = new URL(urlStr, 'https://x/'); } catch { return false; }
  // Scene7 detected by path alone — hostname is irrelevant because
  // customer sites routinely CNAME a vanity domain to Scene7 (e.g.
  // media-assets.brand.example).
  if (u.pathname.startsWith('/is/image/')) {
    return 'scene7';
  }
  if (/^delivery-p\d+-e\d+\.adobeaemcloud\.com$/.test(u.hostname)
      && u.pathname.startsWith('/adobe/assets/urn:')) {
    return 'dm-openapi';
  }
  return false;
}

function buildScene7Rendition(src, { width, format }) {
  // Manipulate the query string verbatim — URL.searchParams percent-
  // encodes `$`, but Scene7's IS/Image template-parameter syntax
  // (`$image=`, `$badge=`, etc.) requires the literal `$`. Encoded
  // form is silently dropped by Scene7's parser, returning the bare
  // template image instead of the personalized composite.
  // Modifiers start at the first `?` or, in a URL without one, at the first
  // `&` (`…/16x9/500&qlt=60`): appending a `?` after path-style modifiers
  // makes Scene7 answer "Problem parsing modifier." (#1443).
  const normalized = src.startsWith('//') ? `https:${src}` : src;
  const qIdx = normalized.indexOf('?');
  const sepIdx = qIdx >= 0 ? qIdx : normalized.indexOf('&');
  const sep = sepIdx >= 0 ? normalized[sepIdx] : '?';
  const base = sepIdx >= 0 ? normalized.slice(0, sepIdx) : normalized;
  const query = sepIdx >= 0 ? normalized.slice(sepIdx + 1) : '';
  const pairs = query.split('&').filter((p) => p);
  // Project deviation from the canonical helper: a bare image preset
  // (`$TF-Desktop-Image-Preset$`) already fixes size and format. Adding
  // `wid` makes Scene7 pad or crop to the preset height, and forcing `fmt`
  // drops transparency, so preset URLs are served exactly as authored
  // (https-normalized), the way the source site requests them.
  if (pairs.some((p) => /^\$[^=]+\$$/.test(p))) {
    return normalized.replace(/^http:\/\//i, 'https://');
  }
  const filtered = pairs.filter((p) => {
    const k = p.split('=')[0];
    return k !== 'wid' && k !== 'fmt';
  });
  filtered.push(`wid=${width}`);
  filtered.push(`fmt=${format}`);
  return `${base}${sep}${filtered.join('&')}`;
}

function buildDmOpenApiRendition(src, { width }) {
  // Synthetic base — see buildScene7Rendition above.
  const url = new URL(src, 'https://x/');
  // `…/original/as/` serves the stored file and ignores `width`; `…/as/` renders
  // these formats at that width. Any other original stays as it is.
  if (/\.(jpe?g|png|webp|avif)$/i.test(url.pathname)) {
    url.pathname = url.pathname.replace(/^(\/adobe\/assets\/urn:[^/]+)\/original\/as\//, '$1/as/');
  }
  url.searchParams.set('width', String(width));
  return url.toString();
}

// The DM Open API host also serves videos (`…/urn:…/play`, video files); only
// `…/urn:…/as/<name>` and `…/original/as/<name>` are images. Video links stay links.
function isDynamicMediaImageUrl(urlStr) {
  const family = detectDynamicMediaUrl(urlStr);
  if (family !== 'dm-openapi') return family === 'scene7';
  const { pathname } = new URL(urlStr, 'https://x/');
  return /^\/adobe\/assets\/urn:[^/]+\/(original\/)?as\/[^/]+$/.test(pathname)
    && !/\.(mp4|m4v|mov|webm|m3u8|mpd)$/i.test(pathname);
}

function findDmOnAnchor(a) {
  if (!a || typeof a.getAttribute !== 'function') return null;
  const href = a.getAttribute('href') || '';
  if (isDynamicMediaImageUrl(href)) return { mode: 'unlinked', dmUrl: href };
  const title = a.getAttribute('title') || '';
  if (isDynamicMediaImageUrl(title)) return { mode: 'linked', dmUrl: title };
  return null;
}

// True when the given anchor is the sole child of a markdown-generated
// <p> wrapper that should be unwrapped so the picture becomes a top-
// level grid cell. P only — NEVER DIV: EDS block content uses <div>
// cells (cards/carousel/columns decorators detect image cells via
// `div.querySelector('picture')`); unwrapping a <div> collapses the
// block's row structure and stops images rendering inside blocks.
// Text-node guard: <p>caption <a href="DM">alt</a></p> must NOT be
// treated as unwrappable — replacing the parent would delete "caption".
// Comparing trimmed textContent of <p> against the anchor's catches this.
function isUnwrappableMarkdownParagraph(anchor) {
  const parent = anchor && anchor.parentElement;
  if (!parent || parent.tagName !== 'P') return false;
  if (parent.children.length !== 1 || parent.firstElementChild !== anchor) return false;
  return parent.textContent.trim() === anchor.textContent.trim();
}

// Sentinel used by the transformer when source <img> alt is empty. Document
// view shows the visible cue; we translate it back to alt="" here so screen
// readers correctly skip decorative images. If an author edits the link
// text away from the sentinel, their edit becomes the real alt — a11y
// improves. Must stay byte-identical to dm-scene7-helpers.js EMPTY_ALT_SENTINEL.
const EMPTY_ALT_SENTINEL = 'Image without alt text';

function linkTextToAlt(linkText) {
  return linkText === EMPTY_ALT_SENTINEL ? '' : linkText;
}

function isUrlLike(text) {
  return /^(?:https?:\/\/|\/\/)/i.test((text || '').trim());
}

// Alt for every anchor shape: a DA link-image or UE asset field puts it in
// `title` (`<a href=DM title=alt>DM</a>`); our older carrier puts it in the
// link text; a linked image's title is the DM URL itself. Link text that is
// just a URL never becomes the alt. The same rule as aem-assets-plugin. A
// title equal to the link text is the link text: decorateButtons() runs
// first and copies the text into an empty title.
function dmAnchorAlt({ mode, title, text }) {
  const trimmedTitle = (title || '').trim();
  const trimmedText = (text || '').trim();
  if (mode === 'unlinked' && trimmedTitle && trimmedTitle !== trimmedText && !isUrlLike(trimmedTitle)) {
    return trimmedTitle;
  }
  return isUrlLike(trimmedText) ? '' : linkTextToAlt(trimmedText);
}

// DA's canvas stamps data-image-index/-version on each image and link-image
// so layout mode can select and replace it; they have to end up on the
// rendered `picture img`.
function copyImageDataAttributes(from, to) {
  if (!from || !to || !from.attributes) return 0;
  let copied = 0;
  [...from.attributes].forEach((attr) => {
    if (attr.name.startsWith('data-image-')) {
      to.setAttribute(attr.name, attr.value);
      copied += 1;
    }
  });
  return copied;
}

function carryImageDataAttributes(removed, added) {
  const imgOf = (node) => {
    if (!node || node.nodeType !== 1) return null;
    if (node.tagName === 'IMG') return node;
    return node.tagName === 'PICTURE' ? node.querySelector('img') : null;
  };
  const from = imgOf(removed);
  const to = imgOf(added);
  if (!from || !to || to.hasAttribute('data-image-index')) return false;
  return copyImageDataAttributes(from, to) > 0;
}

// Blocks such as cards rebuild each picture
// (`picture.replaceWith(createOptimizedPicture(...))`), which drops the
// data-image-* attributes. Only in DA's canvas (where they exist), watch
// <main> and carry them onto the replacement picture.
const DM_OBSERVED_MAINS = new WeakSet();
function keepImageDataOnPictureSwap(main) {
  if (typeof MutationObserver === 'undefined' || DM_OBSERVED_MAINS.has(main)) return;
  if (!main.querySelector('[data-image-index]')) return;
  DM_OBSERVED_MAINS.add(main);
  new MutationObserver((records) => {
    records.forEach((record) => {
      if (record.removedNodes.length === 1 && record.addedNodes.length === 1) {
        carryImageDataAttributes(record.removedNodes[0], record.addedNodes[0]);
      }
    });
  }).observe(main, { childList: true, subtree: true });
}

// ---- Rendering ----
function appendSource(picture, { type, srcset, media }) {
  const source = document.createElement('source');
  if (type) source.type = type;
  source.srcset = srcset;
  if (media) source.setAttribute('media', media);
  picture.append(source);
}

function renderScene7Picture(src, alt) {
  const picture = document.createElement('picture');
  DM_BREAKPOINTS.forEach((bp) => appendSource(picture, {
    type: 'image/webp',
    srcset: buildScene7Rendition(src, { width: bp.width, format: 'webp' }),
    media: bp.media,
  }));
  DM_BREAKPOINTS.forEach((bp) => appendSource(picture, {
    type: 'image/jpeg',
    srcset: buildScene7Rendition(src, { width: bp.width, format: 'jpg' }),
    media: bp.media,
  }));
  const img = document.createElement('img');
  img.src = buildScene7Rendition(src, { width: 750, format: 'jpg' });
  img.alt = alt;
  img.loading = 'lazy';
  picture.append(img);
  return picture;
}

function renderDmOpenApiPicture(src, alt) {
  const picture = document.createElement('picture');
  DM_BREAKPOINTS.forEach((bp) => appendSource(picture, {
    srcset: buildDmOpenApiRendition(src, { width: bp.width }),
    media: bp.media,
  }));
  const img = document.createElement('img');
  img.src = buildDmOpenApiRendition(src, { width: 750 });
  img.alt = alt;
  img.loading = 'lazy';
  picture.append(img);
  return picture;
}

function buildDynamicMediaImages(main) {
  // Anchors carrying DM URLs: a DA link-image (<a href=DM-URL title=alt>,
  // published without its data-edit-as), our older <a href=DM-URL>alt</a>,
  // or <a href=/page title=DM-URL> for the linked case. CommonMark's
  // [text](url "title") syntax survives docx and the title attribute
  // round-trips back to a real HTML attribute at render time.
  main.querySelectorAll('a').forEach((a) => {
    const match = findDmOnAnchor(a);
    if (!match) return;

    const { mode, dmUrl } = match;
    const alt = dmAnchorAlt({ mode, title: a.getAttribute('title'), text: a.textContent });
    const picture = detectDynamicMediaUrl(dmUrl) === 'scene7'
      ? renderScene7Picture(dmUrl, alt)
      : renderDmOpenApiPicture(dmUrl, alt);
    copyImageDataAttributes(a, picture.querySelector('img'));

    // decorateMain() calls decorateButtons() BEFORE buildAutoBlocks(). At
    // that point every DM anchor (linked or unlinked) looks like a plain
    // text link — no <img> yet — so decorateButtons promotes it to a button
    // and adds `button-container` to its sole-child <p>/<div> parent. The
    // unwanted border around the rebuilt <picture> is the visible symptom;
    // for unlinked-in-<div> the leftover `button-container` on a block-cell
    // <div> can also confuse block decorators that filter on classList.
    // Strip both classes BEFORE rebuilding so the cleanup covers every
    // branch below (replaceChildren / replaceWith / parent-replaceWith).
    // Idempotent — no-op when the classes aren't present.
    a.classList.remove('button', 'primary', 'secondary');
    if (a.classList.length === 0) a.removeAttribute('class');
    const buttonContainer = a.parentElement;
    if (
      buttonContainer
      && buttonContainer.classList.contains('button-container')
      && buttonContainer.children.length === 1
    ) {
      buttonContainer.classList.remove('button-container');
      if (buttonContainer.classList.length === 0) buttonContainer.removeAttribute('class');
    }

    if (mode === 'linked') {
      // Keep the outer <a> and its navigation href. Drop the DM URL from title
      // (it's been consumed) and replace the anchor's content with the picture.
      a.removeAttribute('title');
      a.replaceChildren(picture);
      return;
    }

    // Unlinked: the whole anchor is just a carrier for the DM URL.
    // If it's the markdown-generated <p> wrapper around a standalone
    // image, unwrap so the picture becomes a top-level grid cell.
    // NEVER unwrap <div> — those are block-content cells (cards,
    // carousel, columns); unwrapping them collapses the block's row
    // structure and decorators can't find their image cells.
    if (isUnwrappableMarkdownParagraph(a)) {
      a.parentElement.replaceWith(picture);
    } else {
      a.replaceWith(picture);
    }
  });
  keepImageDataOnPictureSwap(main);
}

// Register the DM dispatcher for createOptimizedPicture interop.
// This project does not patch the vendored scripts/aem.js; instead blocks
// import the DM-aware `createOptimizedPicture` exported below, which checks
// this hook and delegates DM URLs to our renderer, so block decorators that
// call createOptimizedPicture(img.src, ...) on Scene7 IS/Image template URLs
// or DM Open API URLs preserve their query parameters instead of having them
// stripped by the path-only optimizer in aem.js.
//
// Returning null for non-DM URLs lets the caller fall through to the
// standard path-only optimization. This is the regression guard for
// non-DM images on the same page.
// eslint-disable-next-line no-underscore-dangle
window.__dmRender__ = (src, alt) => {
  const family = detectDynamicMediaUrl(src);
  if (!family) return null;
  return family === 'scene7'
    ? renderScene7Picture(src, alt)
    : renderDmOpenApiPicture(src, alt);
};

// --- END DM/Scene7 auto-block v2 ---

/**
 * Dynamic Media aware wrapper around aem.js `createOptimizedPicture`.
 * Blocks import this instead of the aem.js export (aem.js is vendored and
 * must not be edited), so Scene7 / DM Open API images keep their URLs.
 * @param {string} src Image URL
 * @param {string} [alt] Alt text
 * @param {boolean} [eager] Load eagerly
 * @param {Array} [breakpoints] Breakpoints
 * @returns {Element} picture element
 */
export function createOptimizedPicture(src, alt = '', eager = false, breakpoints = undefined) {
  // eslint-disable-next-line no-underscore-dangle
  if (typeof window.__dmRender__ === 'function') {
    // eslint-disable-next-line no-underscore-dangle
    const dmPicture = window.__dmRender__(src, alt);
    if (dmPicture) {
      if (eager) dmPicture.querySelector('img')?.setAttribute('loading', 'eager');
      return dmPicture;
    }
  }
  return aemCreateOptimizedPicture(src, alt, eager, breakpoints);
}

/**
 * load fonts.css and set a session storage flag
 */
async function loadFonts() {
  await loadCSS(`${window.hlx.codeBasePath}/styles/fonts.css`);
  try {
    if (!window.location.hostname.includes('localhost')) sessionStorage.setItem('fonts-loaded', 'true');
  } catch (e) {
    // do nothing
  }
}

/**
 * Turns `/widgets/...` links into widget blocks.
 * @param {Element} main The container element
 */
function buildWidgetAutoBlocks(main) {
  const widgetLinks = [...main.querySelectorAll('a[href*="/widgets/"]')];
  widgetLinks.forEach((link) => {
    if (link.closest('.widget')) return;
    const newLink = link.cloneNode(true);
    const widgetBlock = buildBlock('widget', { elems: [newLink] });
    const p = link.closest('p');
    if (
      p
      && p.querySelectorAll('a').length === 1
      && p.querySelector('a') === link
      && p.textContent.trim() === link.textContent.trim()
    ) {
      p.replaceWith(widgetBlock);
    } else {
      link.replaceWith(widgetBlock);
    }
  });
}

/**
 * Builds all synthetic blocks in a container element.
 * @param {Element} main The container element
 */
function buildAutoBlocks(main) {
  try {
    // auto load `*/fragments/*` references
    const fragments = [...main.querySelectorAll('a[href*="/fragments/"]')].filter((f) => !f.closest('.fragment'));
    if (fragments.length > 0) {
      // eslint-disable-next-line import/no-cycle
      import('../blocks/fragment/fragment.js').then(({ loadFragment }) => {
        fragments.forEach(async (fragment) => {
          try {
            const { pathname } = new URL(fragment.href);
            const frag = await loadFragment(pathname);
            fragment.parentElement.replaceWith(...frag.children);
          } catch (error) {
            // eslint-disable-next-line no-console
            console.error('Fragment loading failed', error);
          }
        });
      });
    }
    buildWidgetAutoBlocks(main);
    buildDynamicMediaImages(main);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Auto Blocking failed', error);
  }
}

/**
 * Decorates formatted links to style them as buttons.
 * @param {HTMLElement} main The main container element
 */
function decorateButtons(main) {
  main.querySelectorAll('p a[href]').forEach((a) => {
    a.title = a.title || a.textContent;
    const p = a.closest('p');
    const text = a.textContent.trim();

    // quick structural checks
    if (a.querySelector('img') || p.textContent.trim() !== text) return;

    // skip URL display links
    try {
      if (new URL(a.href).href === new URL(text, window.location).href) return;
    } catch { /* continue */ }

    // require authored formatting for buttonization
    const strong = a.closest('strong');
    const em = a.closest('em');
    if (!strong && !em) return;

    p.className = 'button-wrapper';
    a.className = 'button';
    if (strong && em) { // high-impact call-to-action
      a.classList.add('accent');
      const outer = strong.contains(em) ? strong : em;
      outer.replaceWith(a);
    } else if (strong) {
      a.classList.add('primary');
      strong.replaceWith(a);
    } else {
      a.classList.add('secondary');
      em.replaceWith(a);
    }
  });
}

/**
 * Applies Section Metadata blocks to their sections: `style` values become
 * section classes, other keys become data attributes. The block is removed.
 * (The project's aem.js does not process section metadata.)
 * @param {Element} main The main element
 */
function decorateSectionMetadata(main) {
  main.querySelectorAll(':scope > .section .section-metadata').forEach((meta) => {
    const section = meta.closest('.section');
    const config = readBlockConfig(meta);
    Object.entries(config).forEach(([key, value]) => {
      if (key === 'style') {
        String(value).split(',').map((s) => toClassName(s.trim())).filter(Boolean)
          .forEach((cls) => section.classList.add(cls));
      } else {
        section.dataset[toCamelCase(key)] = value;
      }
    });
    const wrapper = meta.parentElement;
    meta.remove();
    if (wrapper && wrapper !== section && !wrapper.children.length) wrapper.remove();
  });
}

/**
 * Decorates the main element.
 * @param {Element} main The main element
 */
// eslint-disable-next-line import/prefer-default-export
/**
 * Marks default-content roles that CSS would otherwise need sibling selectors for
 * (those break in the DA quick-edit canvas, which wraps each editable element):
 * `p.lead` = short paragraph (up to 300 characters, not all bold) right after an h1/h2,
 * `p.footnote` = small print that starts with its marker (`<p><sup>N</sup>…`, also bold),
 * `p.footnote-continued` = a footnote that follows another footnote, `p.link-row` = a paragraph
 * of two or more plain text links and nothing else (e.g. blog category links), shown as a row.
 * `.long-form` marks a run of running text (legal copy, articles: 3+ headings or 3+ paragraphs
 * over 120 characters); it gets no lead paragraphs and a smaller heading scale.
 * @param {Element} main The container element
 */
function decorateDefaultContentRoles(main) {
  const firstNode = (el) => [...el.childNodes]
    .find((n) => n.nodeType !== 3 || n.textContent.trim());
  const isFootnote = (el) => {
    if (el?.tagName !== 'P') return false;
    const first = firstNode(el);
    return first?.nodeName === 'SUP'
      || (first?.nodeName === 'STRONG' && firstNode(first)?.nodeName === 'SUP');
  };
  const isAllBold = (el) => el.children.length === 1 && el.firstElementChild.tagName === 'STRONG'
    && el.textContent.trim() === el.firstElementChild.textContent.trim();
  const isLongForm = (wrapper) => {
    const kids = [...wrapper.children];
    return kids.filter((el) => /^H[1-6]$/.test(el.tagName)).length > 2
      || kids.filter((el) => el.tagName === 'P' && !isFootnote(el)
        && el.textContent.trim().length > 120).length > 2;
  };
  const isLinkRow = (el) => {
    if (el.tagName !== 'P' || el.querySelector('picture, img, strong, em, .button')) return false;
    const links = [...el.querySelectorAll('a[href]')];
    const linkText = links.map((a) => a.textContent).join('');
    return links.length > 1 && el.textContent.replace(/[\s|·•]/g, '') === linkText.replace(/\s/g, '');
  };
  // page title: the h1 that opens the page (legal, sitemap, compare pages)
  main.querySelector(':scope > .section:first-child > .default-content-wrapper:first-child > h1:first-child')
    ?.classList.add('page-title');
  main.querySelectorAll('.default-content-wrapper').forEach((wrapper) => {
    const longForm = isLongForm(wrapper);
    if (longForm) wrapper.classList.add('long-form');
    [...wrapper.children].forEach((el) => {
      const prev = el.previousElementSibling;
      if (!longForm && el.tagName === 'P' && /^H[12]$/.test(prev?.tagName || '')
        && el.textContent.trim().length <= 300 && !isAllBold(el)) el.classList.add('lead');
      if (isFootnote(el)) el.classList.add('footnote');
      if (isFootnote(el) && isFootnote(prev)) el.classList.add('footnote-continued');
      if (isLinkRow(el)) el.classList.add('link-row');
    });
  });
}

export function decorateMain(main) {
  decorateIcons(main);
  buildAutoBlocks(main);
  decorateSections(main);
  decorateSectionMetadata(main);
  decorateBlocks(main);
  decorateButtons(main);
  decorateDefaultContentRoles(main);
}

/**
 * Loads everything needed to get to LCP.
 * @param {Element} doc The container element
 */
async function loadEager(doc) {
  document.documentElement.lang = 'en';
  decorateTemplateAndTheme();
  const main = doc.querySelector('main');
  if (main) {
    decorateMain(main);
    document.body.classList.add('appear');
    await loadSection(main.querySelector('.section'), waitForFirstImage);
  }

  try {
    /* if desktop (proxy for fast connection) or fonts already loaded, load fonts.css */
    if (window.innerWidth >= 900 || sessionStorage.getItem('fonts-loaded')) {
      loadFonts();
    }
  } catch (e) {
    // do nothing
  }
}

/**
 * Adds Article JSON-LD (BlogPosting) when the page has `Publication Date` metadata.
 * Author "Visible" (or none) is the Visible organization; otherwise a person.
 */
function addArticleJsonLd() {
  const published = getMetadata('publication-date');
  if (!published || Number.isNaN(Date.parse(published))
    || document.head.querySelector('script[data-jsonld="article"]')) return;
  const visible = { '@type': 'Organization', name: 'Visible', url: 'https://www.visible.com' };
  const author = getMetadata('author');
  const image = getMetadata('og:image');
  const canonical = document.querySelector('link[rel="canonical"]')?.href
    || `${window.location.origin}${window.location.pathname}`;
  const data = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: document.querySelector('main h1')?.textContent.trim() || getMetadata('og:title'),
    description: getMetadata('description') || undefined,
    image: image ? new URL(image, window.location.href).href : undefined,
    datePublished: published,
    author: !author || /^visible$/i.test(author) ? visible : { '@type': 'Person', name: author },
    publisher: visible,
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
  };
  const script = document.createElement('script');
  script.type = 'application/ld+json';
  script.dataset.jsonld = 'article';
  script.textContent = JSON.stringify(data);
  document.head.append(script);
}

/**
 * Loads everything that doesn't need to be delayed.
 * @param {Element} doc The container element
 */
async function loadLazy(doc) {
  loadHeader(doc.querySelector('body > header'));

  const main = doc.querySelector('main');
  await loadSections(main);

  const { hash } = window.location;
  const element = hash ? doc.getElementById(hash.substring(1)) : false;
  if (hash && element) element.scrollIntoView();

  loadFooter(doc.querySelector('body > footer'));

  loadCSS(`${window.hlx.codeBasePath}/styles/lazy-styles.css`);
  loadFonts();

  try {
    addArticleJsonLd();
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('Article JSON-LD failed', e);
  }
}

/**
 * Loads everything that happens a lot later,
 * without impacting the user experience.
 */
function loadDelayed() {
  import('./consent-check.js');
  // load anything that can be postponed to the latest here
}

async function loadPage() {
  await loadEager(document);
  await loadLazy(document);
  loadDelayed();
}

loadPage();
