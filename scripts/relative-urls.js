/**
 * Page-relative links and media in shared documents (nav, footer, fragments).
 *
 * Content uses page-relative paths (e.g. `plans`, `../deals`, `images/logo.svg`) so a whole
 * folder of pages can move (e.g. /drafts/ema/m/... -> /m/... -> /...) without editing links.
 * A shared document is written relative to ITS OWN location but rendered inside pages at
 * other depths, so its relative URLs are resolved against the document's URL, not the page's.
 * The result is a root-relative path (no host), so no preview/author host ends up in links.
 */

const ABSOLUTE = /^([a-z][a-z0-9+.-]*:|\/|#)/i;

/**
 * Resolves one relative URL against a base document URL.
 * @param {string} value authored URL
 * @param {string} base URL of the document the value was authored in
 * @returns {string} root-relative path (with query and hash) or the value unchanged
 */
export function resolveRelative(value, base) {
  if (!value || ABSOLUTE.test(value.trim())) return value;
  try {
    const url = new URL(value.trim(), new URL(base, window.location.href));
    return `${url.pathname}${url.search}${url.hash}`;
  } catch (e) {
    return value;
  }
}

/**
 * Rewrites relative a[href], img[src] and source[srcset] in a container against the URL of
 * the document they came from.
 * @param {Element} root container (parsed fragment)
 * @param {string} base URL the fragment document was fetched from (e.g. .../nav.plain.html)
 */
export default function resolveRelativeUrls(root, base) {
  if (!root || !base) return;
  root.querySelectorAll('a[href]').forEach((a) => {
    const href = a.getAttribute('href');
    const resolved = resolveRelative(href, base);
    if (resolved !== href) a.setAttribute('href', resolved);
  });
  root.querySelectorAll('img[src]').forEach((img) => {
    const src = img.getAttribute('src');
    const resolved = resolveRelative(src, base);
    if (resolved !== src) img.setAttribute('src', resolved);
  });
  root.querySelectorAll('source[srcset]').forEach((source) => {
    const srcset = source.getAttribute('srcset');
    const resolved = srcset.split(',').map((part) => {
      const [url, ...desc] = part.trim().split(/\s+/);
      return [resolveRelative(url, base), ...desc].join(' ');
    }).join(', ');
    if (resolved !== srcset) source.setAttribute('srcset', resolved);
  });
}
