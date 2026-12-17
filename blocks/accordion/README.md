# accordion

Library **accordion** block. Purpose: Collapsible question/answer or disclosure list built on native `details`/`summary` (keyboard and screen-reader accessible without extra script).

## Authoring (Document Authoring)

Model: `standalone`

Single block table. One row per item, two cells:

- **Label cell**: the question or item title (plain text).
- **Body cell**: the answer: paragraphs, lists, links.

## Options

Add the option to the block name, e.g. `Accordion (faq)`.

| Option | Effect |
| --- | --- |
| *(none)* | Collapsible list, all items closed. Visible look: flat list with hairline dividers, bold question (18px, 24px from 768px) and a thin caret on the right in a ghost circle (hover tint, dashed keyboard focus ring); answer 13px (16px from 768px). Opening slides and fades in (none with reduced motion). Use it for disclosure lists (legal pages). |
| `faq` | Same look, plus one [FAQPage](https://schema.org/FAQPage) JSON-LD script in the page `<head>`. Every row becomes a `Question` (label text) with an `Answer` (body as plain text: links, lists and formatting are flattened). |

- Several `Accordion (faq)` blocks on one page, including ones loaded from fragments, are merged into **one** FAQPage script. If the same question appears twice, only the first one is kept.
- Only use `faq` for questions and answers that are visible on the page (search engine rule). Do not use it for generic disclosure lists.

### Example

| Accordion (faq) | |
| --- | --- |
| What plans does Visible offer? | Visible offers three unlimited plans: Visible, Visible+ and Visible+ Pro. See [plans](/drafts/ema/m/plans). |
| Who can purchase an annual plan? | New and existing members can choose an annual plan. |

Shared FAQ groups live in fragments under `/drafts/ema/m/fragments/faqs/...` and are embedded with the fragment block; the JSON-LD still covers them.

## Behaviour and fallbacks

- Rows without a body cell are not supported (author both cells).
- Without `faq`, no structured data is written; the look is the same.
- Unknown option names are ignored.

## Universal Editor fields

N/A (Document Authoring project)
