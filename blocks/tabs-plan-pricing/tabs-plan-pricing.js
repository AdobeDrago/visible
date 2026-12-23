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
 *
 * Option `default-tab-N`: open the Nth labeled row (counting from 1).
 *
 * Option `grouped-features`: h4-h6 subheadings after the plan-name heading start the
 * feature area; each subheading (optional leading icon) and the list(s) after it form a
 * feature group. In a single content cell, cards are then split at h2-h3 only.
 *
 * One row (single tab): no toggle is rendered; with one card the card becomes a wide
 * price banner (plan name above, price + notes left, Select CTA + its note right).
 */

let blockCount = 0;

function isCtaParagraph(p) {
  const links = [...p.querySelectorAll('a')];
  if (!links.length) return false;
  const linkText = links.reduce((acc, a) => acc + a.textContent, '');
  return p.textContent.trim() === linkText.trim();
}

function splitByHeading(cell, cardHeading = /^H[2-4]$/) {
  const nodes = [...cell.children];
  const starts = [];
  nodes.forEach((node, i) => {
    if (!cardHeading.test(node.tagName)) return;
    const prev = nodes[i - 1];
    const badge = prev && prev.tagName === 'P' && !isCtaParagraph(prev) && !starts.includes(i - 1);
    starts.push(badge ? i - 1 : i);
  });
  if (!starts.length) return { intro: [], groups: [nodes] };
  const intro = nodes.slice(0, starts[0]);
  const groups = starts.map((start, n) => nodes.slice(start, starts[n + 1]));
  return { intro, groups };
}

const GROUP_HEADING = /^H[4-6]$/;

const ICON = 'picture, img, span.icon';

/* an icon on its own: a bare picture/img/icon (scripts.js unwraps Dynamic Media image
 * paragraphs) or a paragraph holding only an icon */
function isIconElement(el) {
  if (!el) return false;
  if (el.matches(ICON)) return true;
  return el.tagName === 'P' && !!el.querySelector(ICON) && !el.textContent.trim();
}

/* grouped-features: the first h4-h6 after the plan name (or its icon paragraph) */
function groupedFeatureStart(card, heading) {
  const children = [...card.children];
  const from = heading ? children.indexOf(heading) + 1 : 0;
  const index = children.findIndex((el, i) => i >= from && GROUP_HEADING.test(el.tagName));
  if (index < 0) return null;
  const prev = children[index - 1];
  return index - 1 >= from && isIconElement(prev) ? prev : children[index];
}

/* wrap each subheading (+ optional icon paragraph) and the content after it in a group */
function buildFeatureGroups(features) {
  const groups = [];
  let group = null;
  let pendingIcon = null;
  [...features.children].forEach((el) => {
    if (isIconElement(el) && GROUP_HEADING.test(el.nextElementSibling?.tagName || '')) {
      pendingIcon = el;
      return;
    }
    if (GROUP_HEADING.test(el.tagName)) {
      group = document.createElement('div');
      group.className = 'tabs-plan-pricing-feature-group';
      el.classList.add('tabs-plan-pricing-feature-group-title');
      const icon = (pendingIcon?.matches(ICON) ? pendingIcon : pendingIcon?.querySelector(ICON))
        || el.querySelector(':scope > picture, :scope > img, :scope > span.icon');
      if (icon) {
        icon.classList.add('tabs-plan-pricing-feature-group-icon');
        const text = document.createElement('span');
        text.append(...[...el.childNodes].filter((n) => n !== icon));
        el.replaceChildren(icon, text);
      }
      if (pendingIcon && pendingIcon !== icon) pendingIcon.remove();
      pendingIcon = null;
      group.append(el);
      groups.push(group);
      return;
    }
    if (group) group.append(el);
    else groups.push(el);
  });
  features.replaceChildren(...groups);
}

/* struck-through regular price: say so to screen readers too */
function decorateStruckPrice(price) {
  price.querySelectorAll('del, s').forEach((el) => {
    el.classList.add('tabs-plan-pricing-was');
    if (el.querySelector('.tabs-plan-pricing-sr')) return;
    const label = document.createElement('span');
    label.className = 'tabs-plan-pricing-sr';
    label.textContent = 'Regular price ';
    el.prepend(label);
  });
}

function decorateCard(card, grouped) {
  card.classList.add('tabs-plan-pricing-card');
  const heading = card.querySelector('h1, h2, h3, h4, h5, h6');
  const featureStart = grouped ? groupedFeatureStart(card, heading) : null;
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
    if (child.tagName === 'UL' || child.tagName === 'OL' || child === featureStart) inFeatures = true;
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

  // text after the Select CTA is its small print (e.g. "Next step: ...")
  const select = ctas[ctas.length - 1];
  const ctaNotes = select
    // eslint-disable-next-line no-bitwise
    ? texts.filter((p) => select.compareDocumentPosition(p) & Node.DOCUMENT_POSITION_FOLLOWING)
    : [];
  ctaNotes.forEach((p) => p.classList.add('tabs-plan-pricing-cta-note'));

  // text after the heading: price (has <strong>), small notes, then the promo pill (last)
  const price = texts.find((p) => p.querySelector('strong') && !ctaNotes.includes(p));
  if (price) {
    price.classList.add('tabs-plan-pricing-price');
    decorateStruckPrice(price);
  }
  const notes = texts.filter((p) => p !== price && !ctaNotes.includes(p));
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

  if (featureStart) {
    features.classList.add('tabs-plan-pricing-card-features-grouped');
    buildFeatureGroups(features);
  }

  card.replaceChildren(header);
  if (features.children.length) card.append(features);
}

function buildPanelContent(cells, grouped) {
  const content = document.createElement('div');
  content.className = 'tabs-plan-pricing-cards';
  const intro = document.createElement('div');
  intro.className = 'tabs-plan-pricing-intro';

  const filled = cells.filter((c) => c.children.length || c.textContent.trim());
  if (filled.length === 1) {
    const { intro: introNodes, groups } = splitByHeading(filled[0], grouped ? /^H[23]$/ : undefined);
    intro.append(...introNodes);
    groups.forEach((nodes) => {
      const card = document.createElement('div');
      card.append(...nodes);
      decorateCard(card, grouped);
      content.append(card);
    });
  } else {
    filled.forEach((cell) => {
      const card = document.createElement('div');
      card.append(...cell.childNodes);
      decorateCard(card, grouped);
      content.append(card);
    });
  }
  content.classList.add(`tabs-plan-pricing-cards-${content.children.length}`);
  return intro.children.length ? [intro, content] : [content];
}

/* one plan, no toggle: plan name above a banner holding the price (left) and the CTA (right) */
function decorateBanner(card) {
  const header = card.querySelector('.tabs-plan-pricing-card-header');
  if (!header) return;
  card.classList.add('tabs-plan-pricing-card-banner');
  const banner = document.createElement('div');
  banner.className = 'tabs-plan-pricing-banner';
  const body = document.createElement('div');
  body.className = 'tabs-plan-pricing-banner-body';
  const actions = document.createElement('div');
  actions.className = 'tabs-plan-pricing-banner-actions';
  [...header.children].forEach((el) => {
    if (/^H[1-6]$/.test(el.tagName) && !body.children.length) return;
    const isAction = el.matches('.tabs-plan-pricing-select, .tabs-plan-pricing-cta-note');
    (isAction ? actions : body).append(el);
  });
  if (body.children.length) banner.append(body);
  if (actions.children.length) banner.append(actions);
  header.append(banner);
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
  const grouped = block.classList.contains('grouped-features');
  const tablist = document.createElement('div');
  tablist.className = 'tabs-plan-pricing-list';
  tablist.setAttribute('role', 'tablist');

  const rows = [...block.children].filter((row) => row.firstElementChild?.textContent.trim());
  [...block.children].forEach((row) => { if (!rows.includes(row)) row.remove(); });
  if (!rows.length) return;

  // a single tab needs no toggle: render its panel as plain content
  if (rows.length === 1) {
    block.classList.add('tabs-plan-pricing-single');
    const [, ...cells] = [...rows[0].children];
    const panel = document.createElement('div');
    panel.className = 'tabs-plan-pricing-panel';
    panel.append(...buildPanelContent(cells, grouped));
    const cards = panel.querySelectorAll('.tabs-plan-pricing-card');
    if (cards.length === 1) decorateBanner(cards[0]);
    rows[0].replaceWith(panel);
    return;
  }

  const usedIds = new Set();
  const tabs = rows.map((row, i) => {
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
    panel.append(...buildPanelContent(cells, grouped));

    const button = document.createElement('button');
    button.className = 'tabs-plan-pricing-tab';
    button.id = `tab-${id}`;
    button.type = 'button';
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-controls', panel.id);
    button.textContent = label.textContent.trim();
    button.addEventListener('click', () => selectTab(block, tablist, button, panel));

    tablist.append(button);
    row.replaceWith(panel);
    return { button, panel };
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

  const defaults = [...block.classList].filter((name) => name.startsWith('default-tab-'));
  const initial = tabs.find((_, i) => defaults.length === 1 && defaults[0] === `default-tab-${i + 1}`) || tabs[0];
  selectTab(block, tablist, initial.button, initial.panel);
  block.prepend(tablist);
}
