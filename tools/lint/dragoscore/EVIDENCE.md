# Visible DragoScore v2

The [site manifest](site.mjs) pairs the [Visible home page](https://www.visible.com/m/home) with [its EDS preview](https://main--visible--adobedrago.aem.page/m/home). Add a path when it has an actual migrated page and a matching production reference. Navigation and footer fragments are assessed within pages. EDS live is a publication environment, so using it as the editorial reference would compare the migration with itself.

The [workflow](../../../.github/workflows/dragoscore.yml) checks out the scorer and the audited site separately. It records both revisions and checks the deployed `scripts/scripts.js` hash before and after measurement. Every manifest route must yield a usable preview on both viewports. Missing previews or runtime mismatches stop publication. During testing, a push to `code-checks` audits that exact commit on its own EDS preview and saves the results as artifacts. A manual run from a feature branch can measure `main` with that branch's scorer, but cannot publish.

## How the score is calculated

The [rubric](score.mjs) has 31 automated checks. Each category averages its checks' earned fractions. Checks have two to four levels, and higher levels require evidence for the preceding levels. The seven EDS weights below are relative and sum to 95. Each receives its weight multiplied by 90/95 so the EDS category contributes exactly 90 possible points before rounding.

| Category | Relative weight | Checks | What counts as evidence |
| --- | ---: | ---: | --- |
| Repository workflow and review | 10 | 3 | Runtime guidance and modules, executable checks and the actual lint result, issue and source traceability through the PR template and block metadata |
| Reusable blocks and block library | 20 | 4 | Native modules rendered, repeated instances and documented options, matching author guidance and metadata, block sheet coverage |
| Templates and content modeling | 20 | 4 | Implemented and applied template IDs, section metadata and rendered styles, shared regions and fragments, starter sheet coverage |
| Style system and design standards | 20 | 4 | Loaded brand tokens at both widths, repeated authored options, mobile fit and scoped sizing, semantic colors |
| Custom implementations and author tools | 15 | 4 | Pricing cards and billing tabs, coverage map and tab state changes, mobile menu operation, Dynamic Media and image authoring support |
| Prototype integrations and boundaries | 5 | 4 | Plan link destinations, structured Broadband Facts label/value rows, consent gating, navigation free of authoring and local destinations |
| Performance architecture and proof | 5 | 4 | Eager first section, lazy CSS and images, delayed integration loader, measured page-load budget |

**Page demonstration earns up to 5 points** from four checks covering page availability and H1 matches, mobile fit and H1 placement, keyboard interaction, and reproducibility. The placement test allows 80 CSS pixels of difference on each viewport. When the production site is unavailable, only the levels with comparable evidence apply. The report records the missing comparisons and marks the badge with an asterisk.

**Editorial matching earns up to 5 points.** Desktop H1 and H2 matches contribute 2 points in proportion to the number matched. Repeated headings need separate matches. The proportion of unique production three-word phrases found in preview text contributes 3 points. Text is normalized for Unicode, case and whitespace. If no desktop reference can be compared, editorial matching is unavailable and the result is a subtotal out of 95.

## Browser evidence and limits

Playwright loads independent Chromium previews at 1440 × 900 and 390 × 844. It loads the production page once per route and resizes it for the second capture. Screenshots precede interactions. Mobile tests use ArrowRight to change the selected pricing and coverage tabs, verify focus and panel visibility, then use Enter and Escape to open and close the menu. The scorer inspects plan link destinations without submitting a purchase. The demo consent gate is assessed separately from third-party loading. Comments in `scripts/consented.js` provide no integration credit.

Repeated desktop instances can demonstrate reuse within a single page. Seeing the same instance again on mobile doesn't count. A documented block needs an authoring section in its README and matching structure, model and variant metadata. A source URL must match a production route for traceability.

### Authoring libraries

The audit queries `blocks.json` and `templates.json` under both `/library/` and `/tools/sidekick/library/` on preview. Use `name` and `path`, or `key` and `value`. Linked entries must belong to this Visible site, including DA editor or content links under `/adobedrago/visible/`. Only successful, complete sheets with usable rows earn the availability point for each library. The second point is the fraction of implementations listed across both sheets. Duplicate entries count once. An empty inventory earns no completeness points.

- Block inventory includes every `blocks/<id>/<id>.js` or `.css` implementation, including unrendered variants, header and footer.
- Template inventory includes named JS, CSS and HTML implementations under `templates/` and matching template styles identified by body classes or metadata. Shared brand, font, base and lazy CSS are excluded.
- Successful starter metadata takes precedence over the linked slug and normalized display name. A failed or redirected starter cannot verify a template listing.

The summary shows sheet status, starter observations and missing IDs. The JSON preserves the observations for review.

### Performance and screenshots

The scorer records Chromium's navigation `loadEventEnd` in milliseconds for each preview. Each viewport uses one sample on the same runner and network. Mobile is a viewport measurement without simulated network throttling. Later rendering can extend beyond the load event.

When the team has measured representative loads and agreed on limits, commit `tools/lint/dragoscore/load-budget.json` with positive numeric `desktopMs` and `mobileMs` fields. Without valid limits the budget check earns zero. The levels require one complete pair of measurements, all pairs, all routes meeting a common viewport limit, then all routes meeting both limits.

The `dragoscore` artifact contains `dragoscore.json`. The separate `dragoscore-visuals` archive contains the capture manifest, screenshots, pink difference maps, `comparisons.json` and `index.html`. Pixelmatch compares top-aligned screenshots, including excess page height, at a 0.1 threshold. Neither pixel differences nor missing screenshots change the numeric score.
