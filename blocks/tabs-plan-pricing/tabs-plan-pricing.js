import { toClassName } from '../../scripts/aem.js';

/*
 * Tabs Plan Pricing
 * Segmented toggle (e.g. Pay monthly / Pay annually) switching between panels of plan cards.
 *
 * Authoring: one row per tab.
 *   Cell 1: tab label.
 *   Cells 2..n: one plan card per cell (badge, plan name heading, price, promo,
 *               links, CTA, feature list with optional icons).
 *   A single content cell is also accepted; it is split into cards at each
 *   h2-h4 heading (a paragraph directly above a heading travels with that card as its badge).
 */

let blockCount = 0;

function isCtaParagraph(p) {
  const links = [...p.querySelectorAll('a')];
  if (!links.length) return false;
  const linkText = links.reduce((acc, a) => acc + a.textContent, '');
  return p.textContent.trim() === linkText.trim();
}

function splitByHeading(cell) {
  const nodes = [...cell.children];
  const starts = [];
  nodes.forEach((node, i) => {
    if (!/^H[2-4]$/.test(node.tagName)) return;
    const prev = nodes[i - 1];
    const badge = prev && prev.tagName === 'P' && !isCtaParagraph(prev) && !starts.includes(i - 1);
    starts.push(badge ? i - 1 : i);
  });
  if (!starts.length) return { intro: [], groups: [nodes] };
  const intro = nodes.slice(0, starts[0]);
  const groups = starts.map((start, n) => nodes.slice(start, starts[n + 1]));
  return { intro, groups };
}

function decorateCard(card) {
  card.classList.add('tabs-plan-pricing-card');
  const heading = card.querySelector('h1, h2, h3, h4, h5, h6');
  const header = document.createElement('div');
  header.className = 'tabs-plan-pricing-card-header';
  const features = document.createElement('div');
  features.className = 'tabs-plan-pricing-card-features';

  if (heading) {
    let prev = heading.previousElementSibling;
    while (prev) {
      if (prev.tagName === 'P') prev.classList.add('tabs-plan-pricing-badge');
      prev = prev.previousElementSibling;
    }
  }

  // header holds everything up to the first list; the list(s) and anything after are features
  let inFeatures = false;
  let afterHeading = !heading;
  const ctas = [];
  const texts = [];
  [...card.children].forEach((child) => {
    if (child.tagName === 'UL' || child.tagName === 'OL') inFeatures = true;
    if (child === heading) afterHeading = true;
    if (!inFeatures && child.tagName === 'P' && !child.classList.contains('tabs-plan-pricing-badge')) {
      if (isCtaParagraph(child)) {
        child.classList.add('tabs-plan-pricing-cta');
        ctas.push(child);
      } else if (afterHeading && !child.querySelector('picture, img')) {
        texts.push(child);
      }
    }
    (inFeatures ? features : header).append(child);
  });

  // last CTA is the select button; earlier ones are plain links (e.g. "Full details")
  ctas.forEach((p, i) => p.classList.add(i === ctas.length - 1 ? 'tabs-plan-pricing-select' : 'tabs-plan-pricing-details'));

  // text after the heading: price (has <strong>), small notes, then the promo pill (last)
  const price = texts.find((p) => p.querySelector('strong'));
  if (price) price.classList.add('tabs-plan-pricing-price');
  const notes = texts.filter((p) => p !== price);
  notes.forEach((p, i) => p.classList.add(i === notes.length - 1 && notes.length > 1
    ? 'tabs-plan-pricing-promo' : 'tabs-plan-pricing-note'));

  features.querySelectorAll('li').forEach((li) => {
    const icon = li.querySelector(':scope > picture, :scope > img, :scope > span.icon');
    if (icon) {
      icon.classList.add('tabs-plan-pricing-feature-icon');
      li.classList.add('tabs-plan-pricing-feature-has-icon');
      // keep the label (text + footnote sup) together beside the icon
      const text = document.createElement('span');
      text.className = 'tabs-plan-pricing-feature-text';
      text.append(...[...li.childNodes].filter((n) => n !== icon));
      li.append(text);
    }
  });

  // repeated CTA texts ("Full details", "Select this plan") get the plan name in their
  // accessible name; the visible text stays first so voice control still matches it
  const planName = heading?.textContent.trim();
  if (planName) {
    ctas.forEach((p) => p.querySelectorAll('a').forEach((a) => {
      const text = a.textContent.trim();
      if (text && !a.hasAttribute('aria-label') && !text.includes(planName)) {
        a.setAttribute('aria-label', `${text}, ${planName}`);
      }
    }));
  }

  card.replaceChildren(header);
  if (features.children.length) card.append(features);
}

function buildPanelContent(cells) {
  const content = document.createElement('div');
  content.className = 'tabs-plan-pricing-cards';
  const intro = document.createElement('div');
  intro.className = 'tabs-plan-pricing-intro';

  const filled = cells.filter((c) => c.children.length || c.textContent.trim());
  if (filled.length === 1) {
    const { intro: introNodes, groups } = splitByHeading(filled[0]);
    intro.append(...introNodes);
    groups.forEach((nodes) => {
      const card = document.createElement('div');
      card.append(...nodes);
      decorateCard(card);
      content.append(card);
    });
  } else {
    filled.forEach((cell) => {
      const card = document.createElement('div');
      card.append(...cell.childNodes);
      decorateCard(card);
      content.append(card);
    });
  }
  content.classList.add(`tabs-plan-pricing-cards-${content.children.length}`);
  return intro.children.length ? [intro, content] : [content];
}

function selectTab(block, tablist, button, panel) {
  block.querySelectorAll(':scope > .tabs-plan-pricing-panel').forEach((p) => p.setAttribute('aria-hidden', true));
  tablist.querySelectorAll('button').forEach((btn) => {
    btn.setAttribute('aria-selected', false);
    btn.setAttribute('tabindex', '-1');
  });
  panel.setAttribute('aria-hidden', false);
  button.setAttribute('aria-selected', true);
  button.removeAttribute('tabindex');
  tablist.style.setProperty('--tabs-plan-pricing-index', [...tablist.querySelectorAll('button')].indexOf(button));
}

export default function decorate(block) {
  blockCount += 1;
  const prefix = `tabs-plan-pricing-${blockCount}`;
  const tablist = document.createElement('div');
  tablist.className = 'tabs-plan-pricing-list';
  tablist.setAttribute('role', 'tablist');

  const rows = [...block.children].filter((row) => row.firstElementChild?.textContent.trim());
  [...block.children].forEach((row) => { if (!rows.includes(row)) row.remove(); });
  if (!rows.length) return;

  const usedIds = new Set();
  rows.forEach((row, i) => {
    const [label, ...cells] = [...row.children];
    // ids stay unique when two tabs share a label
    let id = `${prefix}-${toClassName(label.textContent) || i}`;
    if (usedIds.has(id)) id = `${id}-${i}`;
    usedIds.add(id);

    const panel = document.createElement('div');
    panel.className = 'tabs-plan-pricing-panel';
    panel.id = `tabpanel-${id}`;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', `tab-${id}`);
    panel.setAttribute('aria-hidden', i !== 0);
    panel.append(...buildPanelContent(cells));

    const button = document.createElement('button');
    button.className = 'tabs-plan-pricing-tab';
    button.id = `tab-${id}`;
    button.type = 'button';
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-controls', panel.id);
    button.setAttribute('aria-selected', i === 0);
    if (i !== 0) button.setAttribute('tabindex', '-1');
    button.textContent = label.textContent.trim();
    button.addEventListener('click', () => selectTab(block, tablist, button, panel));

    tablist.append(button);
    row.replaceWith(panel);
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

  // sliding selection pill behind the tabs (decorative)
  const indicator = document.createElement('span');
  indicator.className = 'tabs-plan-pricing-indicator';
  indicator.setAttribute('aria-hidden', 'true');
  tablist.prepend(indicator);
  tablist.style.setProperty('--tabs-plan-pricing-count', rows.length);
  tablist.style.setProperty('--tabs-plan-pricing-index', 0);

  block.prepend(tablist);
}
