// eslint-disable-next-line import/no-unresolved
import { toClassName } from '../../scripts/aem.js';

/**
 * Option `steps`: every content cell of a panel is one step card.
 * A card is `<li><details><summary>label + title</summary>body</details></li>`, open from
 * 768px; on smaller screens only the first card starts open (source behaviour).
 * The summary holds the paragraphs before the first heading (e.g. "Step 1:")
 * and the heading itself; everything after the heading is the collapsible body.
 * @param {Element} tabpanel the tab panel (row) holding the step cells
 */
function decorateSteps(tabpanel) {
  const cells = [...tabpanel.children].filter((cell) => cell.textContent.trim() || cell.querySelector('picture'));
  if (!cells.length) return;
  const list = document.createElement('ol');
  list.className = 'tabs-steps';
  const openAll = window.matchMedia('(width >= 768px)').matches;
  cells.forEach((cell, index) => {
    const li = document.createElement('li');
    li.className = 'tabs-step';
    const heading = cell.querySelector(':scope > :is(h1, h2, h3, h4, h5, h6)');
    if (!heading) {
      // no title: plain, non-collapsible card
      const body = document.createElement('div');
      body.className = 'tabs-step-body';
      body.append(...cell.childNodes);
      li.append(body);
      list.append(li);
      return;
    }
    const details = document.createElement('details');
    details.open = openAll || index === 0;
    const summary = document.createElement('summary');
    summary.className = 'tabs-step-header';
    const title = document.createElement('span');
    title.className = 'tabs-step-title';
    // everything up to and including the heading goes into the summary
    let node = cell.firstChild;
    while (node && node !== heading) {
      const next = node.nextSibling;
      if (node.nodeType === Node.ELEMENT_NODE && node.textContent.trim()) {
        const label = document.createElement('span');
        label.className = 'tabs-step-label';
        label.append(...node.childNodes);
        title.append(label, ' ');
      }
      node.remove();
      node = next;
    }
    const name = document.createElement('span');
    name.className = 'tabs-step-name';
    name.append(...heading.childNodes);
    title.append(name);
    // keep the heading level for document outline, inside the summary
    heading.replaceChildren(title);
    summary.append(heading);
    const body = document.createElement('div');
    body.className = 'tabs-step-body';
    body.append(...cell.childNodes);
    details.append(summary, body);
    li.append(details);
    list.append(li);
  });
  tabpanel.replaceChildren(list);
}

/**
 * Price units in panel tables ("$55/mo", "$300/yr"): wrap the unit in a span so it can be
 * set smaller than the amount (Visible rate tables). Text is unchanged.
 * @param {Element} tabpanel the tab panel
 */
function decoratePriceUnits(tabpanel) {
  tabpanel.querySelectorAll('td').forEach((cell) => {
    [...cell.childNodes].forEach((node) => {
      if (node.nodeType !== Node.TEXT_NODE) return;
      const match = node.textContent.match(/^(.*\d)(\/[a-z]+)(\s*)$/i);
      if (!match) return;
      const [, amount, unitText, trailing] = match;
      const unit = document.createElement('span');
      unit.className = 'tabs-price-unit';
      unit.textContent = unitText;
      node.replaceWith(amount, unit, trailing);
    });
  });
}

export default async function decorate(block) {
  const isSteps = block.classList.contains('steps');
  // build tablist
  const tablist = document.createElement('div');
  tablist.className = 'tabs-list';
  tablist.setAttribute('role', 'tablist');

  const selectTab = (button, tabpanel, focus) => {
    block.querySelectorAll('[role=tabpanel]').forEach((panel) => {
      panel.setAttribute('aria-hidden', true);
    });
    tablist.querySelectorAll('button').forEach((btn) => {
      btn.setAttribute('aria-selected', false);
      btn.setAttribute('tabindex', '-1');
    });
    tabpanel.setAttribute('aria-hidden', false);
    button.setAttribute('aria-selected', true);
    button.removeAttribute('tabindex');
    if (focus) button.focus();
  };

  // decorate tabs and tabpanels
  const tabs = [...block.children].map((child) => child.firstElementChild);
  tabs.forEach((tab, i) => {
    const id = toClassName(tab.textContent);

    // decorate tabpanel
    const tabpanel = block.children[i];
    tabpanel.className = 'tabs-panel';
    tabpanel.id = `tabpanel-${id}`;
    tabpanel.setAttribute('aria-hidden', !!i);
    tabpanel.setAttribute('aria-labelledby', `tab-${id}`);
    tabpanel.setAttribute('role', 'tabpanel');

    // build tab button
    const button = document.createElement('button');
    button.className = 'tabs-tab';
    button.id = `tab-${id}`;
    button.innerHTML = tab.innerHTML;
    button.setAttribute('aria-controls', `tabpanel-${id}`);
    button.setAttribute('aria-selected', !i);
    button.setAttribute('role', 'tab');
    button.setAttribute('type', 'button');
    if (i) button.setAttribute('tabindex', '-1');
    button.addEventListener('click', () => selectTab(button, tabpanel));
    tablist.append(button);
    tab.remove();

    if (isSteps) decorateSteps(tabpanel);
    else decoratePriceUnits(tabpanel);
  });

  // keyboard support (WAI-ARIA tabs pattern): left/right arrows, Home, End
  tablist.addEventListener('keydown', (e) => {
    const buttons = [...tablist.querySelectorAll('[role=tab]')];
    const current = buttons.indexOf(document.activeElement);
    if (current < 0) return;
    let next;
    if (e.key === 'ArrowRight') next = (current + 1) % buttons.length;
    else if (e.key === 'ArrowLeft') next = (current - 1 + buttons.length) % buttons.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = buttons.length - 1;
    else return;
    e.preventDefault();
    const target = buttons[next];
    selectTab(target, block.querySelector(`#${target.getAttribute('aria-controls')}`), true);
  });

  block.prepend(tablist);
}
