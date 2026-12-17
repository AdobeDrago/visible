/*
 * Accordion Block
 * Recreate an accordion
 * https://www.hlx.live/developer/block-collection/accordion
 */

// Option `faq`: Q&A collected from every `.accordion.faq` block on the page
// (including blocks inside fragments) feed one FAQPage JSON-LD script.
const FAQ_SCRIPT_ID = 'accordion-faq-jsonld';
const faqEntries = new Map();

function toPlainText(element) {
  const clone = element.cloneNode(true);
  // keep paragraphs / list items apart when flattening
  clone.querySelectorAll('p, li, br, h1, h2, h3, h4, h5, h6').forEach((el) => el.append(' '));
  return clone.textContent.replace(/\s+/g, ' ').trim();
}

function updateFaqJsonLd() {
  let script = document.getElementById(FAQ_SCRIPT_ID);
  if (!faqEntries.size) {
    script?.remove();
    return;
  }
  if (!script) {
    script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = FAQ_SCRIPT_ID;
    document.head.append(script);
  }
  script.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [...faqEntries].map(([name, text]) => ({
      '@type': 'Question',
      name,
      acceptedAnswer: { '@type': 'Answer', text },
    })),
  });
}

export default function decorate(block) {
  const isFaq = block.classList.contains('faq');
  [...block.children].forEach((row) => {
    // decorate accordion item label
    const label = row.children[0];
    const summary = document.createElement('summary');
    summary.className = 'accordion-item-label';
    summary.append(...label.childNodes);
    // decorate accordion item body
    const body = row.children[1];
    body.className = 'accordion-item-body';
    // decorate accordion item
    const details = document.createElement('details');
    details.className = 'accordion-item';
    details.append(summary, body);
    row.replaceWith(details);

    if (isFaq) {
      const question = toPlainText(summary);
      const answer = toPlainText(body);
      // first occurrence wins when the same question is authored twice
      if (question && answer && !faqEntries.has(question)) faqEntries.set(question, answer);
    }
  });
  if (isFaq) updateFaqJsonLd();
}
