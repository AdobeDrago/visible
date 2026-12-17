import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { catalogCoverage, codeTemplates, verifiedSheet } from './library.mjs';
import { live, routeUrl } from './site.mjs';
import { scoreBlocks } from '../standards-score.mjs';

// The seven original EDS weights total 95. Scale them together to 90 before rounding.
const weights = [10, 20, 20, 20, 15, 5, 5].map((weight) => (90 * weight) / 95);
const round = (value) => Number(value.toFixed(2));
const normalize = (value) => value.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim();

function phrases(value) {
  const words = normalize(value).match(/[\p{L}\p{N}]+/gu) || [];
  return new Set(words.slice(2).map((word, i) => [words[i], words[i + 1], word].join(' ')));
}

export function comparePage(reference, candidate) {
  const remaining = candidate.headings.map(normalize);
  const headings = reference.headings.map(normalize).filter(Boolean);
  let headingsMatched = 0;
  headings.forEach((heading) => {
    const index = remaining.indexOf(heading);
    if (index >= 0) {
      remaining.splice(index, 1);
      headingsMatched += 1;
    }
  });
  const title = normalize(reference.h1);
  const source = phrases(reference.text);
  const target = phrases(candidate.text);
  if (!headings.length || !source.size) throw Error('Live page has no comparable headings or phrases');
  return {
    headingsMatched,
    headingsTotal: headings.length,
    phrasesMatched: [...source].filter((phrase) => target.has(phrase)).length,
    phrasesTotal: source.size,
    h1Matches: Boolean(title) && title === normalize(candidate.h1),
  };
}

// Higher levels build on lower ones. Missing prerequisites cannot be skipped.
function check(name, ...levels) {
  const missing = levels.findIndex((level) => !level);
  const rating = missing < 0 ? levels.length : missing;
  return {
    name, rating, maximum: levels.length, evidence: levels.slice(0, rating),
  };
}

function group(name, weight, checks) {
  const strength = checks.reduce((sum, item) => sum + item.rating / item.maximum, 0)
    / checks.length;
  return {
    name, weight, points: weight * strength, checks,
  };
}

const budgetPath = 'tools/lint/dragoscore/load-budget.json';

function readOptionalJson(root, file) {
  const path = join(root, file);
  if (!existsSync(path)) return undefined;
  const data = readFileSync(path, 'utf8');
  try {
    return JSON.parse(data);
  } catch (error) {
    process.stderr.write(`Ignoring invalid JSON in ${file}. ${error.message}\n`);
    return null;
  }
}

export function performanceBudgetCheck(pages, budget) {
  const name = 'Measured mobile and desktop performance budget';
  const missingBudget = { name, rating: 0, maximum: 4 };
  if (budget === undefined) {
    return { ...missingBudget, evidence: [`No limits configured in ${budgetPath}`] };
  }
  const positive = (n) => Number.isFinite(n) && n > 0;
  if (!positive(budget?.desktopMs) || !positive(budget?.mobileMs)) {
    return { ...missingBudget, evidence: [`${budgetPath} requires positive desktopMs and mobileMs limits`] };
  }
  const measured = pages.filter((p) => positive(p.candidate.loadMs) && positive(p.mobile.loadMs));
  const allMeasured = measured.length > 0 && measured.length === pages.length;
  const desktop = measured.filter((p) => p.candidate.loadMs <= budget.desktopMs).length;
  const mobile = measured.filter((p) => p.mobile.loadMs <= budget.mobileMs).length;
  return check(
    name,
    measured.length && `${measured.length}/${pages.length} preview routes measured against ${budgetPath} (${budget.desktopMs} ms desktop, ${budget.mobileMs} ms mobile)`,
    allMeasured && `Measured every route on both viewports. ${desktop} desktop and ${mobile} mobile routes met the budget`,
    allMeasured && (desktop === pages.length || mobile === pages.length) && 'Every route meets the budget on at least one common viewport',
    allMeasured && desktop === pages.length && mobile === pages.length && 'Every route meets both load budgets',
  );
}

function libraryCheck(name, sheets, coverage) {
  const sources = sheets.filter(verifiedSheet)
    .map((sheet) => `${sheet.entries} nonempty library rows at ${sheet.url}`);
  const evidence = sources.length ? [sources.join(' and ')] : [];
  let rating = sources.length ? 1 : 0;
  if (rating && coverage.total > 0) {
    rating += coverage.listed.length / coverage.total;
    evidence.push(`${coverage.listed.length}/${coverage.total} implementations listed`);
  }
  return {
    name, rating: round(rating), maximum: 2, evidence,
  };
}

// Visible reuses blocks several times on a single page. Count desktop instances
// only, so the same block seen at two viewport widths never proves reuse.
function repeated(instances) {
  const seen = new Set();
  const duplicates = new Set();
  instances.forEach((id) => {
    if (seen.has(id)) duplicates.add(id);
    seen.add(id);
  });
  return duplicates;
}

function authoringContracts(root, source, modules) {
  const contracts = new Map();
  modules.forEach((id) => {
    const docs = source(`blocks/${id}/README.md`);
    const metadata = readOptionalJson(root, `blocks/${id}/metadata.json`);
    if (metadata?.variantName === id && metadata.canonicalModel
      && metadata.contentPattern?.structure && /^## Authoring\b/m.test(docs)) {
      contracts.set(id, { docs, metadata });
    }
  });
  return contracts;
}

function documentedVariant(contracts, variant) {
  const [id, option] = variant.split('.');
  const contract = contracts.get(id);
  if (!option || !contract) return false;
  const { options } = contract.metadata;
  return contract.docs.includes(`\`${option}\``)
    || (Array.isArray(options) && options.some((item) => item?.class === option));
}

export function scoreAudit(root, pages, qualityPassed, { blocks = [], templates = [] } = {}) {
  if (!pages.length) throw Error('No preview routes to score');
  const has = (file) => existsSync(join(root, file));
  const source = (file) => (has(file) ? readFileSync(join(root, file), 'utf8') : '');
  const script = source('scripts/scripts.js');
  const workflow = source('.github/workflows/main.yaml');
  const files = readdirSync(join(root, 'blocks'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  const blockIds = files.filter((id) => has(`blocks/${id}/${id}.js`) || has(`blocks/${id}/${id}.css`));
  const modules = files.filter((id) => /^export default\s/m.test(source(`blocks/${id}/${id}.js`)));
  const templateIds = codeTemplates(root, script, pages);
  const libraryCoverage = {
    blocks: catalogCoverage(blockIds, blocks),
    templates: catalogCoverage(templateIds, templates),
  };
  const contracts = authoringContracts(root, source, modules);
  const sources = new Set(pages.map(({ route }) => routeUrl(live, route)));
  const traced = [...contracts.values()].filter(({ metadata }) => sources.has(metadata.sourceUrl));
  const { rules } = scoreBlocks(root);
  const clean = (rule) => rules.some((r) => (
    r.rule === rule && r.total > 0 && r.passing === r.total
  ));
  const { length: total } = pages;
  const count = (test) => pages.filter(test).length;
  const instances = pages.flatMap(({ candidate }) => (
    candidate.blocks.filter((id) => modules.includes(id))
  ));
  const rendered = new Set(instances);
  const reused = repeated(instances);
  const variants = pages.flatMap(({ candidate }) => candidate.variants.filter((id) => (
    candidate.blocks.includes(id.split('.')[0]) && documentedVariant(contracts, id)
  )));
  const repeats = repeated(variants);
  const modeled = count(({ candidate: p }) => p.templateApplied && p.template.split(',')
    .some((name) => templateIds.includes(name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''))));
  const sections = count(({ candidate: p }) => p.sectionStyles > 0);
  const themed = count(({ candidate: p, mobile: m }) => p.brandTokens && m.brandTokens);
  const shells = count(({ candidate: p, mobile: m }) => p.nav && p.footer && m.nav && m.footer);
  const fits = count(({ mobile: p }) => p.fits);
  const desktop = count((p) => p.reference);
  const mobile = count((p) => p.liveMobile);
  const paired = count((p) => p.reference && p.liveMobile);
  const recorded = count((p) => (p.reference || p.unavailable?.desktop)
    && (p.liveMobile || p.unavailable?.mobile));
  const titles = count((p) => p.editorial?.h1Matches);
  const closeTop = (a, b) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 80;
  const aligned = count((p) => p.reference && p.liveMobile
    && closeTop(p.mobile.h1Top, p.liveMobile.h1Top)
    && closeTop(p.reference.h1Top, p.candidate.h1Top));
  const plans = (p) => p.blocks.includes('tabs-plan-pricing') && p.planTabs >= 2 && p.planCards > 0;
  const coverage = (p) => p.blocks.includes('tabs-coverage-map') && p.coverageTabs >= 2 && p.mapImage;
  const pricing = count(({ candidate: p }) => plans(p));
  const controls = pages.some((p) => plans(p.mobile)) && pages.some((p) => coverage(p.mobile));
  const planKeyboard = pages.some((p) => plans(p.mobile) && p.mobile.planChanges);
  const mapKeyboard = pages.some((p) => coverage(p.mobile) && p.mobile.coverageChanges);
  const menuKeyboard = pages.some((p) => p.mobile.nav && p.mobile.menuToggles);
  const handoffs = count(({ candidate: p }) => plans(p) && p.planLink);
  const handoffPair = pages.some(({ candidate: p, mobile: m }) => (
    plans(p) && p.planLink && plans(m) && m.planLink && m.planChanges
  ));
  const facts = count(({ candidate: p }) => p.blocks.includes('cards-plan-facts') && p.planFacts > 0);
  const matchingFacts = count(({ candidate: p, mobile: m }) => p.planFacts > 0
    && m.planFacts === p.planFacts && p.blocks.includes('cards-plan-facts') && m.blocks.includes('cards-plan-facts'));
  const images = count(({ candidate: p, mobile: m }) => p.dynamicImages > 0 && m.dynamicImages > 0);
  const links = count(({ candidate: p, mobile: m }) => p.links > 0 && m.links > 0
    && p.legacyLinks === 0 && m.legacyLinks === 0);
  const delayed = /await loadLazy\(document\);\s*loadDelayed\(\);/.test(script)
    && script.includes("import('./consent-check.js')");
  const consent = source('scripts/consent-check.js');
  const gated = consent.includes('const consented = hasConsent()')
    && /if \(consented\)\s*\{\s*loadConsented\(\)/.test(consent)
    && consent.includes("import('./consented.js')");
  const eager = /await loadSection\([^;]*waitForFirstImage\)/.test(script);
  const lazy = script.includes('await loadSections(') && script.includes('lazy-styles.css');
  // The scaffold's comment-only consented.js is not an integration.
  const integration = source('scripts/consented.js').replace(/\/\*[\s\S]*?\*\//g, '');
  const loader = /^\s*(?:await\s+)?(?:import\b|(?:loadScript|fetch)\()/m.test(integration);
  const previews = pages.every((p) => p.candidate.status === 200 && p.mobile.status === 200);
  const demonstrable = (n, detail) => n > 0 && `${n}/${total} routes ${detail}`;
  const groups = [
    group('Repository workflow and review', weights[0], [
      check(
        'Repository guidance and architecture',
        source('AGENTS.md').includes('scripts/aem.js') && 'Repository guidance covers the vendored runtime',
        modules.length > 0 && has('scripts/aem.js') && 'EDS runtime and block modules',
        has('tools/lint/project-checks.mjs') && qualityPassed && 'Documented boundaries and passing project checks',
      ),
      check(
        'Executable quality workflow',
        /^\s*(-\s+)?run:\s+npm run check\s*$/m.test(workflow) && 'Code checks configured',
        has('tools/lint/project-checks.mjs') && 'Project lint present',
        qualityPassed && 'npm run check passed on the audited checkout',
      ),
      check(
        'Requirements and review traceability',
        /issue/i.test(source('.github/pull_request_template.md')) && 'PR template requests an issue',
        has('tools/lint/pr-checks.mjs') && workflow.includes('npm run check:pr') && 'Automated branch preview check',
        traced.length > 0 && `${traced.length} authoring contracts reference an audited production URL`,
      ),
    ]),
    group('Reusable blocks and block library', weights[1], [
      check(
        'Native block implementations',
        modules.length > 0 && `${modules.length} native modules with default exports`,
        rendered.size > 0 && `${rendered.size} rendered native block types`,
        reused.size > 0 && `${reused.size} native types rendered more than once`,
        planKeyboard && mapKeyboard && 'Pricing and coverage selectors exercised',
      ),
      check(
        'Variants and composition reuse',
        rendered.size > 0 && 'Rendered native blocks',
        reused.size > 0 && 'Repeated native block types',
        repeats.size > 0 && `${repeats.size} repeated documented block options`,
      ),
      check(
        'Documented authoring contracts',
        modules.some((id) => /^## Authoring\b/m.test(source(`blocks/${id}/README.md`))) && 'Block authoring guidance',
        contracts.size > 0 && `${contracts.size} matching README and metadata pairs`,
        [...rendered].some((id) => contracts.has(id)) && 'Documented block renders',
        [...reused].some((id) => contracts.has(id)) && 'Documented block exercised in multiple instances',
      ),
      libraryCheck('Block library coverage', blocks, libraryCoverage.blocks),
    ]),
    group('Templates and content modeling', weights[2], [
      check(
        'Repeatable page pattern models',
        templateIds.length > 0 && `${templateIds.length} template implementations`,
        demonstrable(modeled, 'apply a template implemented in the repository'),
        modeled === total && reused.size > 0 && 'All routes apply a known template with repeated blocks in scope',
      ),
      check(
        'Section and metadata authoring',
        script.includes('decorateSections(main);') && 'EDS section decoration',
        script.includes('decorateSectionMetadata(main);') && 'Section metadata decoration',
        demonstrable(sections, 'show section styles beyond generated block containers'),
        sections === total && modeled === total && 'Section styles and template metadata applied across scope',
      ),
      check(
        'Portable composition and shared content',
        modules.includes('fragment') && 'Fragment module',
        demonstrable(shells, 'render shared header and footer at both widths'),
        shells === total && reused.size > 0 && 'Shared regions across scope and repeated native content blocks',
      ),
      libraryCheck('Template library coverage', templates, libraryCoverage.templates),
    ]),
    group('Style system and design standards', weights[3], [
      check(
        'Shared style foundation',
        has('styles/styles.css') && 'Base stylesheet',
        has('styles/brand.css') && source('styles/styles.css').includes('brand.css') && 'Base imports brand stylesheet',
        demonstrable(themed, 'expose computed brand tokens on both viewports'),
        themed === total && 'Brand tokens verified on every route',
      ),
      check(
        'Theme and author-selectable variants',
        themed > 0 && 'Brand tokens observed',
        variants.length > 0 && 'Documented block options rendered',
        repeats.size > 0 && 'Repeated documented options observed',
      ),
      check(
        'Sizing and component ownership',
        has('styles/styles.css') && 'Base styles',
        demonstrable(fits, 'fit 390px'),
        fits === total && clean('block-scope') && 'All routes fit and all applicable blocks pass selector scoping',
        fits === total && clean('rem-sizing') && clean('block-scope') && 'All routes fit mobile and scoped sizing rules pass',
      ),
      check(
        'Semantic colors',
        has('.stylelintrc.json') && 'Stylelint configuration',
        /--background-color:\s*var\(--/.test(source('styles/brand.css')) && 'Semantic background token aliases the palette',
        clean('no-hardcoded-color') && 'All applicable blocks pass token color checks',
      ),
    ]),
    group('Custom implementations and author tools', weights[4], [
      check(
        'Plan pricing and billing periods',
        modules.includes('tabs-plan-pricing') && 'Pricing module',
        demonstrable(pricing, 'render multiple billing tabs and plan cards'),
        planKeyboard && 'Mobile keyboard changes the billing panel',
      ),
      check(
        'Coverage map and plan comparison controls',
        modules.includes('tabs-coverage-map') && 'Coverage module',
        controls && 'Pricing and coverage tabs with cards and map image rendered on mobile',
        (mapKeyboard || planKeyboard) && 'Keyboard selection verified',
        mapKeyboard && planKeyboard && 'Both tab panels switch by keyboard',
      ),
      check(
        'Customer navigation',
        modules.includes('header') && 'Header module',
        demonstrable(shells, 'render navigable shared regions'),
        shells === total && menuKeyboard && 'Mobile menu opens and closes by keyboard',
      ),
      check(
        'Dynamic Media and authoring utilities',
        script.includes('buildDynamicMediaImages(main);') && 'Dynamic Media auto-blocking',
        script.includes('keepImageDataOnPictureSwap(main);') && 'Authoring image attribute preservation wired',
        demonstrable(images, 'load Dynamic Media images on both viewports'),
      ),
    ]),
    group('Prototype integrations and boundaries', weights[5], [
      check(
        'Plan selection handoff',
        source('blocks/tabs-plan-pricing/tabs-plan-pricing.js').includes('tabs-plan-pricing-select') && 'Plan select CTA decorator',
        demonstrable(handoffs, 'declare a Visible plan destination'),
        handoffPair && 'Valid plan handoff on both viewports and keyboard billing change',
      ),
      check(
        'Broadband Facts delivery',
        modules.includes('cards-plan-facts') && 'Plan facts module',
        demonstrable(facts, 'render structured plan fact rows'),
        matchingFacts === facts && 'Same nonzero row counts across both viewports',
      ),
      check(
        'Consent boundary',
        consent.includes('function hasConsent()') && 'Consent decision function',
        delayed && gated && 'Delayed consent demo gates the consented module',
      ),
      check(
        'Public navigation and handoffs',
        pages.every((p) => p.candidate.status === 200) && 'Reachable preview pages',
        demonstrable(links, 'have clean links at both widths'),
        links === total && shells === total && 'Shared regions and clean destinations across scope',
      ),
    ]),
    group('Performance architecture and proof', weights[6], [
      check(
        'Eager first section and hero media',
        eager && 'First section waits for its first image',
        pages.some((p) => p.candidate.eagerImage) && 'Eager image in desktop main',
        pages.some((p) => p.candidate.eagerImage && p.mobile.eagerImage) && 'Eager images on both viewports',
      ),
      check(
        'Below-fold loading',
        lazy && 'Lazy phase',
        pages.some((p) => p.candidate.styles.includes('/styles/lazy-styles.css')) && 'Lazy stylesheet delivered',
        pages.some((p) => p.candidate.lazyImages > 0) && 'Lazy images observed',
      ),
      check(
        'Delayed third-party loading',
        loader && 'Consented module contains a loader',
        delayed && gated && 'Loader gated after lazy phase',
      ),
      performanceBudgetCheck(pages, readOptionalJson(root, budgetPath)),
    ]),
    group('Page demonstration and accessibility', 5, [
      check(
        'Scoped page availability',
        previews && 'All required routes respond',
        ...(desktop ? [
          titles > 0 && `${titles}/${desktop} available live H1s match`,
          titles > desktop / 2 && 'Majority of compared titles match',
          titles === desktop && 'All compared titles match',
        ] : []),
      ),
      check(
        'Matched responsive evidence',
        previews && 'Both viewports captured',
        demonstrable(fits, 'fit mobile'),
        ...(paired ? [
          fits === total && aligned > paired / 2 && `${aligned}/${paired} compared routes align within 80px on both viewports`,
          fits === total && aligned === paired && 'All compared routes align on both viewports',
        ] : []),
      ),
      check(
        'Keyboard and accessibility checks',
        controls && 'Interactive controls present',
        (mapKeyboard || planKeyboard) && 'Keyboard operation verified',
        mapKeyboard && planKeyboard && menuKeyboard && 'Coverage, pricing and navigation exercised by keyboard',
      ),
      check(
        'Retest and reproducibility',
        total > 0 && 'Route manifest executed',
        pages.every((p) => p.candidate.status === 200 && p.candidate.url) && 'Preview responses and final URLs retained',
        pages.every((p) => p.mobile.status === 200 && p.mobile.url) && 'Mobile preview responses and final URLs retained',
        recorded === total && 'Each live comparison recorded a result or a reason for unavailability',
      ),
    ]),
  ];
  const sum = (field) => pages.reduce((n, page) => n + (page.editorial?.[field] ?? 0), 0);
  const editorial = {
    headingsMatched: sum('headingsMatched'),
    headingsTotal: sum('headingsTotal'),
    phrasesMatched: sum('phrasesMatched'),
    phrasesTotal: sum('phrasesTotal'),
  };
  const wording = desktop ? 2 * (editorial.headingsMatched / editorial.headingsTotal)
    + 3 * (editorial.phrasesMatched / editorial.phrasesTotal) : null;
  const eds = groups.slice(0, 7).reduce((n, item) => n + item.points, 0);
  const demo = groups[7].points;
  const score = round(eds + demo + (wording ?? 0));
  const scoreMaximum = desktop ? 100 : 95;
  const partial = paired < total;
  return {
    score,
    scoreMaximum,
    badgeMessage: `${Math.round(score)}/${scoreMaximum}${partial ? '*' : ''}`,
    coverage: { desktop, mobile, total },
    libraryCoverage,
    edsCapability: round(eds),
    pageDemonstration: round(demo),
    editorialMatching: wording === null ? null : round(wording),
    editorial,
    categories: groups.map((g) => ({ ...g, weight: round(g.weight), points: round(g.points) })),
  };
}
