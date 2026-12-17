/*
 * Blog share buttons widget (/widgets/blog/share-buttons.html).
 * Instagram links to Visible's profile; X and Facebook open share dialogs for this page;
 * "Copy link" copies the page URL and announces it in a polite live region.
 * The shared URL is the canonical link if present, else the current URL without query/hash.
 */

const STATUS_MS = 2000;

function pageUrl() {
  const canonical = document.querySelector('link[rel="canonical"]')?.href;
  if (canonical) return canonical;
  const { origin, pathname } = window.location;
  return `${origin}${pathname}`;
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  // fallback for non-secure contexts / older browsers
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.append(field);
  field.select();
  const ok = document.execCommand('copy');
  field.remove();
  if (!ok) throw new Error('copy command failed');
}

/**
 * @param {Element} widget The widget block element (class `share-buttons`)
 */
export default function decorate(widget) {
  const url = encodeURIComponent(pageUrl());
  const x = widget.querySelector('[data-share="x"]');
  if (x) x.href = `https://x.com/intent/post?url=${url}`;
  const facebook = widget.querySelector('[data-share="facebook"]');
  if (facebook) facebook.href = `https://www.facebook.com/sharer/sharer.php?u=${url}`;

  const copy = widget.querySelector('[data-share="copy"]');
  const status = widget.querySelector('.share-buttons-status');
  if (!copy || !status) return;
  let timer;
  copy.addEventListener('click', async () => {
    try {
      await copyText(pageUrl());
      status.textContent = 'Copied Link!';
    } catch {
      status.textContent = 'Could not copy the link';
    }
    clearTimeout(timer);
    timer = setTimeout(() => { status.textContent = ''; }, STATUS_MS);
  });
}
