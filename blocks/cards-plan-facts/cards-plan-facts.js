/*
 * Cards Plan Facts
 * One item per plan: plan name heading, short description, and an FCC
 * "Broadband Facts" label (bordered box of label/value rows and links).
 *
 * Authoring: one row per plan.
 *   Two cells: intro (heading + description) | facts label content.
 *   One cell:  the heading and the first paragraph after it form the intro;
 *              everything after that is the facts label.
 * Inside the label, a paragraph or list item that starts with bold text and
 * continues with more text renders as a label/value row (bold = label).
 *
 * Label items get a role class from their structure (and their neighbours),
 * and a rule class (1, 2 or 8px black bar above the item) following the
 * FCC broadband label layout. Unrecognised content keeps the plain styles.
 */

const P = 'cards-plan-facts';

function splitSingleCell(cell) {
  const children = [...cell.children];
  const headingIndex = children.findIndex((el) => /^H[1-6]$/.test(el.tagName));
  let end = headingIndex;
  if (headingIndex >= 0) {
    const next = children[headingIndex + 1];
    if (next && next.tagName === 'P') end = headingIndex + 1;
  }
  const intro = document.createElement('div');
  const label = document.createElement('div');
  children.forEach((el, i) => (i <= end ? intro : label).append(el));
  return [intro, label];
}

function decorateRows(label) {
  label.querySelectorAll('p, li').forEach((el) => {
    const first = el.firstElementChild;
    if (!first || !['STRONG', 'B'].includes(first.tagName)) return;
    // first child must be the leading content
    const leading = el.firstChild;
    if (leading !== first && leading.textContent.trim()) return;
    const rest = el.textContent.replace(first.textContent, '').trim();
    if (!rest) {
      el.classList.add(`${P}-group`);
      if (first.textContent.trim().endsWith(':')) el.classList.add(`${P}-subgroup`);
      return;
    }
    el.classList.add(`${P}-row`);
    const name = document.createElement('span');
    name.className = `${P}-row-label`;
    const value = document.createElement('span');
    value.className = `${P}-row-value`;
    first.remove();
    name.append(first);
    value.append(...el.childNodes);
    el.replaceChildren(name, value);
    // generic value links ("Read our Policy") repeat across rows: add the row label to
    // their accessible name, keeping the visible text first
    const rowLabel = name.textContent.trim();
    value.querySelectorAll('a').forEach((a) => {
      const text = a.textContent.trim();
      if (text && rowLabel && !a.hasAttribute('aria-label') && !text.includes(rowLabel)) {
        a.setAttribute('aria-label', `${text}, ${rowLabel}`);
      }
    });
  });
}

/* role of a top-level label item, from its own structure and the previous item */
function roleOf(el, prevRole, isFirstRow, isLast) {
  if (/^H[1-6]$/.test(el.tagName)) return 'title';
  const cl = el.classList;
  if (cl.contains(`${P}-subgroup`)) return 'subgroup';
  if (cl.contains(`${P}-group`)) return 'group';
  if (cl.contains(`${P}-row`)) {
    if (el.querySelector('a') || isFirstRow) return 'row-head';
    if (['subgroup', 'row-indented', 'row-head'].includes(prevRole)) return 'row-indented';
    return 'row-item';
  }
  if (el.tagName !== 'P') return '';
  const text = el.textContent.trim();
  const links = el.querySelectorAll('a');
  if (links.length === 1 && links[0].textContent.trim() === text) return 'link';
  if (isLast && text && !/\s/.test(text)) return 'id';
  if (prevRole === 'group') return links.length ? 'description' : 'detail';
  return 'note';
}

/* thickness of the rule drawn above an item, given its role and the previous role */
function ruleOf(role, prev, isFirstRow) {
  if (!prev) return 0;
  if (prev === 'title') return 2;
  const isRow = prev.startsWith('row');
  switch (role) {
    case 'group':
      if (prev === 'group') return 0;
      return prev === 'row-head' ? 8 : 2;
    case 'subgroup':
      if (prev === 'group') return 0;
      return isRow ? 1 : 2;
    case 'row-head':
      if (prev === 'row-head') return 0;
      return isFirstRow ? 8 : 2;
    case 'note':
      return isRow || prev === 'description' ? 2 : 0;
    case 'row-item':
      return ['group', 'row-item'].includes(prev) ? 0 : 2;
    default:
      return 0;
  }
}

function decorateLabel(label) {
  label.className = `${P}-label`;
  decorateRows(label);
  label.querySelectorAll('ul, ol').forEach((list) => list.classList.add(`${P}-list`));

  const items = [...label.children];
  let prev = '';
  let seenRow = false;
  items.forEach((el, i) => {
    const isRow = el.classList.contains(`${P}-row`);
    const isFirstRow = isRow && !seenRow;
    const role = roleOf(el, prev, isFirstRow, i === items.length - 1);
    if (role) el.classList.add(`${P}-${role}`);
    const rule = ruleOf(role, prev, isFirstRow);
    if (rule) el.classList.add(`${P}-rule-${rule}`);
    if (isRow) seenRow = true;
    prev = role;
  });
}

export default function decorate(block) {
  const ul = document.createElement('ul');
  ul.className = `${P}-cards`;
  [...block.children].forEach((row) => {
    const cells = [...row.children].filter((c) => c.children.length || c.textContent.trim());
    if (!cells.length) return;
    const li = document.createElement('li');
    li.className = `${P}-card`;

    let intro;
    let label;
    if (cells.length === 1) {
      [intro, label] = splitSingleCell(cells[0]);
    } else {
      const [first, ...rest] = cells;
      intro = first;
      label = document.createElement('div');
      rest.forEach((c) => label.append(...c.childNodes));
    }
    intro.className = `${P}-intro`;
    li.append(intro);
    if (label.children.length || label.textContent.trim()) {
      decorateLabel(label);
      li.append(label);
    }
    ul.append(li);
  });
  block.replaceChildren(ul);
}
