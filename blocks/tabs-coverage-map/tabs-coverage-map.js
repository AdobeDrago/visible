import { toClassName } from '../../scripts/aem.js';

/*
 * Tabs Coverage Map
 * Pill toggle switching between coverage map panels inside a card.
 *
 * Authoring: one row per tab.
 *   Cell 1: tab label (e.g. "Visible", "Visible+, Visible+ Pro").
 *   Cell 2: panel content - map image, optional "Coverage details" link,
 *           legend (a list; an icon/image in a list item becomes its swatch).
 *   Any further cells are appended to the same panel.
 */

let blockCount = 0;

const BLOCK_TAGS = 'p, ul, ol, div, h1, h2, h3, h4, h5, h6, table, pre, blockquote';

/*
 * aem.js wrapTextNodes() wraps a whole cell in one <p> when the cell starts
 * with a <picture> and has more content, nesting the authored paragraphs and
 * list inside it. Lift block-level children back out so each is a panel child.
 */
function unwrapNestedParagraphs(panel) {
  panel.querySelectorAll(':scope > p').forEach((p) => {
    if (!p.querySelector(`:scope > :is(${BLOCK_TAGS})`)) return;
    const parts = [];
    let inline = null;
    [...p.childNodes].forEach((node) => {
      if (node.nodeType === Node.ELEMENT_NODE && node.matches(BLOCK_TAGS)) {
        inline = null;
        parts.push(node);
      } else if (node.nodeType === Node.ELEMENT_NODE && node.tagName === 'PICTURE') {
        inline = null;
        parts.push(node);
      } else if (node.textContent.trim() || node.nodeType === Node.ELEMENT_NODE) {
        if (!inline) {
          inline = document.createElement('p');
          parts.push(inline);
        }
        inline.append(node);
      }
    });
    p.replaceWith(...parts);
  });
}

/*
 * "Coverage details" line: the first text paragraph after the map becomes the
 * label, the paragraph right after it becomes a tooltip opened by an info
 * button (hover, keyboard focus; Escape dismisses).
 */
function decorateDetails(panel, id) {
  const paragraphs = [...panel.querySelectorAll(':scope > p')]
    .filter((p) => !p.classList.contains('tabs-coverage-map-map')
      && !p.classList.contains('tabs-coverage-map-link')
      && !p.querySelector('picture, img')
      && p.textContent.trim());
  const [label] = paragraphs;
  if (!label) return;
  label.classList.add('tabs-coverage-map-details');
  const tipSource = label.nextElementSibling;
  if (!tipSource || tipSource.tagName !== 'P' || !paragraphs.includes(tipSource)) return;

  const anchor = document.createElement('span');
  anchor.className = 'tabs-coverage-map-tip-anchor';
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'tabs-coverage-map-tip-trigger';
  trigger.setAttribute('aria-label', `More about ${label.textContent.trim()}`);
  trigger.textContent = 'ⓘ';
  const tip = document.createElement('span');
  tip.className = 'tabs-coverage-map-tip';
  tip.id = `${id}-tip`;
  tip.setAttribute('role', 'tooltip');
  tip.append(...tipSource.childNodes);
  trigger.setAttribute('aria-describedby', tip.id);
  tipSource.remove();

  anchor.append(trigger, tip);
  label.append(' ', anchor);

  const reset = () => anchor.classList.remove('is-dismissed');
  trigger.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') anchor.classList.add('is-dismissed');
  });
  trigger.addEventListener('blur', reset);
  anchor.addEventListener('pointerleave', reset);
}

function decoratePanel(panel, id) {
  unwrapNestedParagraphs(panel);
  const firstPic = panel.querySelector('picture');
  if (firstPic) {
    let holder = firstPic.closest('p');
    if (!holder || holder.parentElement !== panel) {
      holder = document.createElement('div');
      firstPic.replaceWith(holder);
      holder.append(firstPic);
    }
    holder.classList.add('tabs-coverage-map-map');
  }
  panel.querySelectorAll('ul, ol').forEach((list) => {
    list.classList.add('tabs-coverage-map-legend');
    list.querySelectorAll('li').forEach((li) => {
      const swatch = li.querySelector(':scope > picture, :scope > img, :scope > span.icon');
      if (swatch) swatch.classList.add('tabs-coverage-map-swatch');
    });
  });
  panel.querySelectorAll(':scope > p').forEach((p) => {
    if (p.classList.contains('tabs-coverage-map-map')) return;
    const links = [...p.querySelectorAll('a')];
    const linkText = links.reduce((acc, a) => acc + a.textContent, '');
    if (links.length && p.textContent.trim() === linkText.trim()) p.classList.add('tabs-coverage-map-link');
  });
  decorateDetails(panel, id);
}

function selectTab(block, tablist, button, panel) {
  block.querySelectorAll('.tabs-coverage-map-panel').forEach((p) => p.setAttribute('aria-hidden', true));
  tablist.querySelectorAll('button').forEach((btn) => {
    btn.setAttribute('aria-selected', false);
    btn.setAttribute('tabindex', '-1');
  });
  panel.setAttribute('aria-hidden', false);
  button.setAttribute('aria-selected', true);
  button.removeAttribute('tabindex');
  // position of the sliding selection pill
  tablist.style.setProperty('--tcm-index', [...tablist.children].indexOf(button));
}

export default function decorate(block) {
  blockCount += 1;
  const prefix = `tabs-coverage-map-${blockCount}`;
  const tablist = document.createElement('div');
  tablist.className = 'tabs-coverage-map-list';
  tablist.setAttribute('role', 'tablist');

  const panels = document.createElement('div');
  panels.className = 'tabs-coverage-map-panels';

  const rows = [...block.children].filter((row) => row.firstElementChild?.textContent.trim());
  if (!rows.length) {
    // no tab labels authored: drop the empty rows instead of rendering an empty toggle
    block.replaceChildren();
    return;
  }

  const usedIds = new Set();
  rows.forEach((row, i) => {
    const [label, ...cells] = [...row.children];
    // ids stay unique when two tabs share a label
    let id = `${prefix}-${toClassName(label.textContent) || i}`;
    if (usedIds.has(id)) id = `${id}-${i}`;
    usedIds.add(id);

    const panel = document.createElement('div');
    panel.className = 'tabs-coverage-map-panel';
    panel.id = `tabpanel-${id}`;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', `tab-${id}`);
    panel.setAttribute('aria-hidden', i !== 0);
    cells.forEach((cell) => panel.append(...cell.childNodes));
    decoratePanel(panel, id);

    const button = document.createElement('button');
    button.className = 'tabs-coverage-map-tab';
    button.id = `tab-${id}`;
    button.type = 'button';
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-controls', panel.id);
    button.setAttribute('aria-selected', i === 0);
    if (i !== 0) button.setAttribute('tabindex', '-1');
    const text = document.createElement('span');
    text.className = 'tabs-coverage-map-tab-label';
    text.textContent = label.textContent.trim();
    button.append(text);
    button.addEventListener('click', () => selectTab(block, tablist, button, panel));

    tablist.append(button);
    panels.append(panel);
  });

  tablist.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const buttons = [...tablist.querySelectorAll('button')];
    const current = buttons.indexOf(document.activeElement);
    if (current < 0) return;
    let next = current;
    if (e.key === 'ArrowRight') next = (current + 1) % buttons.length;
    if (e.key === 'ArrowLeft') next = (current - 1 + buttons.length) % buttons.length;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = buttons.length - 1;
    e.preventDefault();
    buttons[next].focus();
    buttons[next].click();
  });

  tablist.style.setProperty('--tcm-count', rows.length || 1);
  tablist.style.setProperty('--tcm-index', 0);
  tablist.classList.add('has-indicator');

  block.replaceChildren(tablist, panels);
}
