/*
 * Drago standards score (soft check: reports and grades, never fails the build).
 * Checks every block against the Drago EDS block and design standards and
 * prints a Markdown report with a percentage and a letter grade.
 *   node tools/lint/standards-score.mjs                     report to stdout
 *   node tools/lint/standards-score.mjs --json score.json   also write a shields.io badge file
 *   node tools/lint/standards-score.mjs --notice            one-line GitHub Actions notice instead
 *
 * Intentional exceptions: add a comment with a reason on the line itself or the line above:
 *   CSS: /* drago-allow no-hardcoded-color -- logo color is fixed by the brand guide *\/
 *   JS:  // drago-allow js-import-extensions -- remote module served by DA
 * Allowed findings don't lower the score, but the report counts them.
 */
import {
  existsSync, readdirSync, readFileSync, writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const BLOCKS = 'blocks';

export const RULES = {
  'no-hardcoded-color': { weight: 3, title: 'Colors come from design tokens' },
  'block-scope': { weight: 3, title: 'Every selector targets the block (uses its class)' },
  'no-important-or-id': { weight: 2, title: 'No !important and no ID selectors' },
  'rem-sizing': { weight: 2, title: 'Use rem for type, spacing and layout sizes' },
  'default-decorate': { weight: 2, title: 'Block JS exports a default decorate function' },
  'js-import-extensions': { weight: 1, title: 'Relative imports name the .js file' },
  'block-files': { weight: 1, title: 'Block folder holds only its JS, CSS and docs files' },
};

const COLOR_PROPS = /^(color|background(-color)?|border(-(top|right|bottom|left|block|inline))?(-color)?|outline(-color)?|fill|stroke|(box|text)-shadow|caret-color|accent-color|text-decoration(-color)?|column-rule(-color)?)$/;
const NAMED_COLORS = /(^|[\s,(])(white|black|red|green|blue|gray|grey|orange|yellow|purple|pink|navy|teal|silver|maroon|olive|lime|aqua|fuchsia)(?=$|[\s,)])/i;
const COLOR_FUNCTION = /\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(([^()]*(\([^()]*\))*[^()]*)\)/gi;
// min-* and max-* (min-width, max-height, ...) are left out: px caps and floors are fine.
const SIZE_PROPS = /^(font-size|line-height|letter-spacing|word-spacing|text-indent|padding|margin|gap|row-gap|column-gap|width|height|inset|top|right|bottom|left|flex-basis|grid-template-(columns|rows)|grid-auto-(columns|rows))(-.+)?$/;
const PX = /(-?\d*\.?\d+)px\b/g;
const HAIRLINE_PX = 2; // borders and hairline offsets may stay in px

/** Allow rules on the line with the reason and the next line only. */
function recordExceptions(comment, start, allows) {
  comment.replace(/\*\/$/, '').split('\n').forEach((line, i) => {
    const match = line.match(/\bdrago-allow\s+([\w-]+(?:\s*,\s*[\w-]+)*)\s+--\s+\S/);
    if (!match) return;
    const rules = match[1].split(/\s*,\s*/);
    [start + i, start + i + 1].forEach((n) => allows.set(n, [...(allows.get(n) || []), ...rules]));
  });
}

/** Keep source lines intact. Only comments with a reason can grant a local exception. */
function stripComments(text, kind, allows = new Map()) {
  const pattern = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g;
  return text.replace(pattern, (token, offset) => {
    if (token.startsWith('/*') || (kind === 'js' && token.startsWith('//'))) {
      if (token.includes('drago-allow')) {
        recordExceptions(token, text.slice(0, offset).split('\n').length, allows);
      }
    } else if (kind === 'js' || token.startsWith('//')) {
      return token;
    }
    // Quoted data URLs in Visible's CSS contain semicolons and SVG markup.
    return token.replace(/[^\n]/g, ' ');
  });
}

/**
 * Minimal CSS walker: yields rule selectors and declarations with line numbers and the
 * enclosing at-rules. Enough for scoring; stylelint does the real syntax checking.
 */
export function walkCss(source, allows) {
  const css = stripComments(source, 'css', allows);
  const items = [];
  const stack = [];
  let buffer = '';
  let line = 1;
  const flushLine = () => line - (buffer.match(/\n/g) || []).length + (buffer.match(/^\s*/)[0].match(/\n/g) || []).length;
  [...css].forEach((char) => {
    if (char === '{') {
      const prelude = buffer.trim();
      const at = prelude.startsWith('@') ? prelude.slice(1).split(/[\s(]/)[0].toLowerCase() : null;
      if (!at) {
        items.push({
          type: 'rule', selector: prelude, line: flushLine(), atRules: stack.filter((s) => s.at).map((s) => s.at),
        });
      }
      stack.push({ at, selector: at ? null : prelude });
      buffer = '';
    } else if (char === '}' || char === ';') {
      const text = buffer.trim();
      const rule = [...stack].reverse().find((s) => !s.at);
      if (text && rule && text.includes(':')) {
        const colon = text.indexOf(':');
        items.push({
          type: 'decl',
          prop: text.slice(0, colon).trim().toLowerCase(),
          value: text.slice(colon + 1).trim(),
          line: flushLine(),
          atRules: stack.filter((s) => s.at).map((s) => s.at),
        });
      }
      if (char === '}') stack.pop();
      buffer = '';
    } else {
      buffer += char;
    }
    if (char === '\n') line += 1;
  });
  return items;
}

/** Splits a selector list on top-level commas. */
function splitSelectors(list) {
  const parts = [];
  let depth = 0;
  let current = '';
  [...list].forEach((char) => {
    if (char === '(' || char === '[') depth += 1;
    if (char === ')' || char === ']') depth -= 1;
    if (char === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  });
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function hardcodedColor(prop, value) {
  if (/#[0-9a-f]{3,8}\b/i.test(value)) return 'hex color';
  const literal = [...value.matchAll(COLOR_FUNCTION)]
    .find((match) => /\d/.test(match[2].replace(/var\([^()]*\)/g, '')));
  if (literal) return `${literal[1]}() color`;
  if ((prop.startsWith('--') || COLOR_PROPS.test(prop)) && NAMED_COLORS.test(value)) return 'named color';
  return null;
}

function checkCss(block, file, text, allows) {
  const findings = [];
  const scope = new RegExp(`\\.${RegExp.escape(block)}(-wrapper|-container)?(?![\\w-])`);
  const add = (rule, line, message) => findings.push({
    rule, file, line, message,
  });
  walkCss(text, allows).forEach((item) => {
    if (item.type === 'rule') {
      if (item.atRules.some((at) => ['keyframes', 'font-face', 'property', 'page'].includes(at))) return;
      splitSelectors(item.selector).forEach((selector) => {
        // Context like `.section.dark .hero` or `main .hero a` is fine; a selector that never
        // names the block (or its -wrapper/-container) styles things outside it.
        // header and footer render into the page's <header>/<footer>, scoped by element name.
        const scoped = scope.test(selector)
          || (['header', 'footer'].includes(block) && new RegExp(`^${block}(?![\\w-])`).test(selector));
        if (!scoped) add('block-scope', item.line, `selector "${selector}" doesn't target .${block}`);
        if (/#[a-z_-]/i.test(selector.replace(/\[[^\]]*\]/g, ''))) {
          add('no-important-or-id', item.line, `ID selector in "${selector}"`);
        }
      });
      return;
    }
    if (/!\s*important\b/i.test(item.value)) add('no-important-or-id', item.line, `!important on ${item.prop}`);
    const color = hardcodedColor(item.prop, item.value);
    if (color) add('no-hardcoded-color', item.line, `${color} in ${item.prop}: ${item.value}`);
    if (!item.prop.startsWith('--') && SIZE_PROPS.test(item.prop)) {
      const px = [...item.value.matchAll(PX)].find((m) => Math.abs(parseFloat(m[1])) > HAIRLINE_PX);
      if (px) add('rem-sizing', item.line, `${item.prop}: ${item.value} uses px`);
    }
  });
  return findings;
}

function checkJs(block, file, text, allows) {
  const findings = [];
  const code = stripComments(text, 'js', allows);
  const lineOf = (index) => code.slice(0, index).split('\n').length;
  if (!/(?:^|[;}])\s*export\s+default\s+(?:(?:async\s+)?function\b|decorate\b)/m.test(code)) {
    findings.push({
      rule: 'default-decorate', file, line: 1, message: 'no default exported decorate function',
    });
  }
  const imports = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"`])((?:\.{1,2})?\/[^'"`]+)\1/g;
  [...code.matchAll(imports)].forEach((match) => {
    if (!/\.(m?js|json)$/.test(match[2])) {
      findings.push({
        rule: 'js-import-extensions', file, line: lineOf(match.index), message: `import "${match[2]}" has no .js extension`,
      });
    }
  });
  return findings;
}

function checkFiles(block, files) {
  const allowed = new Set([`${block}.js`, `${block}.css`, `${block}.json`, 'README.md', 'metadata.json']);
  return files.filter((name) => !allowed.has(name)).map((name) => ({
    rule: 'block-files', file: join(BLOCKS, block, name), line: 1, message: `unexpected file ${name}`,
  }));
}

export function grade(score) {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'F';
}

/** Scores every block. Pure apart from reading files under `root`. */
export function scoreBlocks(root = '.') {
  const dir = join(root, BLOCKS);
  const blocks = existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isDirectory()).map((d) => d.name).sort()
    : [];
  const results = blocks.map((block) => {
    const files = readdirSync(join(dir, block));
    const findings = [];
    const applies = new Set(['block-files']);
    const scan = (name, check, kind) => {
      if (!files.includes(name)) return;
      const file = join(BLOCKS, block, name);
      const text = readFileSync(join(root, file), 'utf8');
      const allows = new Map();
      check(block, file, text, allows).forEach((finding) => {
        const allowed = (allows.get(finding.line) || []).includes(finding.rule);
        findings.push({ ...finding, allowed });
      });
      Object.keys(RULES).filter((rule) => (kind === 'css'
        ? ['no-hardcoded-color', 'block-scope', 'no-important-or-id', 'rem-sizing']
        : ['default-decorate', 'js-import-extensions']).includes(rule)).forEach((rule) => applies.add(rule));
    };
    scan(`${block}.css`, checkCss, 'css');
    scan(`${block}.js`, checkJs, 'js');
    checkFiles(block, files).forEach((finding) => findings.push({ ...finding, allowed: false }));
    return { block, findings, applies };
  });

  const rules = Object.entries(RULES).map(([rule, { weight, title }]) => {
    const relevant = results.filter((r) => r.applies.has(rule));
    const passing = relevant.filter((r) => !r.findings.some((f) => f.rule === rule && !f.allowed));
    return {
      rule, weight, title, total: relevant.length, passing: passing.length,
    };
  }).filter((r) => r.total);
  const weightSum = rules.reduce((sum, r) => sum + r.weight, 0);
  const score = weightSum
    ? Math.round((rules.reduce((sum, r) => sum + r.weight * (r.passing / r.total), 0)
      / weightSum) * 100)
    : 0;
  return {
    score, grade: grade(score), rules, results,
  };
}

const BADGE_COLORS = {
  A: 'brightgreen', B: 'green', C: 'yellow', D: 'orange', F: 'red',
};

export function badge({ score, grade: letter }) {
  return {
    schemaVersion: 1, label: 'Drago | Standards', message: `${score}% ${letter}`, color: BADGE_COLORS[letter],
  };
}

/** Priority marker; the Actions summary can't color text. Green is reserved for 100%. */
export function marker(percent) {
  if (percent >= 100) return '🟢';
  if (percent >= 80) return '🟡';
  return percent >= 60 ? '🟠' : '🔴';
}

/** Rounds down, so a rule with any failing block never shows as 100%. */
const percentOf = (passing, total) => (total ? Math.floor((passing / total) * 100) : 100);

export function report({
  score, grade: letter, rules, results,
}) {
  const open = results.flatMap((r) => r.findings.filter((f) => !f.allowed));
  const allowed = results.flatMap((r) => r.findings.filter((f) => f.allowed));
  const lines = [
    '## Drago standards report',
    '',
    `${marker(score)} **Score: ${score}% (${letter})**. ${results.length} blocks, ${open.length} findings, ${allowed.length} allowed with a reason.`,
    'This check reports only; it never blocks a merge.',
    '',
    '| | Rule | Weight | Blocks passing |',
    '| --- | --- | --- | --- |',
    ...rules.map((r) => {
      const percent = percentOf(r.passing, r.total);
      return `| ${marker(percent)} | \`${r.rule}\`: ${r.title} | ${r.weight} | ${r.passing} / ${r.total} (${percent}%) |`;
    }),
    '',
    '🟢 100%, done · 🟡 80–99%, low priority · 🟠 60–79%, medium · 🔴 under 60%, high',
    '',
  ];
  // Low priority: rules a few blocks away from 100%, with the blocks to fix.
  const nearly = rules.filter((r) => marker(percentOf(r.passing, r.total)) === '🟡');
  if (nearly.length) {
    lines.push('**Quick wins** (🟡 rules, a few blocks to fix):', '');
    nearly.forEach((r) => {
      const blocks = results
        .filter((b) => b.findings.some((f) => f.rule === r.rule && !f.allowed))
        .map((b) => `\`${b.block}\``);
      lines.push(`- \`${r.rule}\`: ${blocks.join(', ')}`);
    });
    lines.push('');
  }
  results.filter((r) => r.findings.some((f) => !f.allowed)).forEach((r) => {
    const items = r.findings.filter((f) => !f.allowed);
    lines.push(`<details><summary><code>${r.block}</code>: ${items.length} findings</summary>`, '');
    items.slice(0, 25).forEach((f) => lines.push(`- \`${f.file}:${f.line}\` ${f.rule}: ${f.message.replace(/\|/g, '\\|')}`));
    if (items.length > 25) lines.push(`- …and ${items.length - 25} more`);
    lines.push('', '</details>');
  });
  return `${lines.join('\n')}\n`;
}

/** One-line GitHub Actions annotation, shown in the pull request's checks. */
export function notice({ score, grade: letter, results }) {
  const findings = results.flatMap((r) => r.findings);
  const open = findings.filter((f) => !f.allowed).length;
  const allowed = findings.length - open;
  // workflow-command escaping: %, CR, LF everywhere; also : and , in properties
  const data = (text) => text.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  const property = (text) => data(text).replace(/:/g, '%3A').replace(/,/g, '%2C');
  const title = property(`Drago standards: ${score}% (${letter})`);
  return `::notice title=${title}::${open} findings in ${results.length} blocks, `
    + `${allowed} allowed with a reason. Report only; it doesn't block merging. `
    + 'Full report on the run\'s Summary page.\n';
}

function main() {
  const result = scoreBlocks('.');
  if (process.argv.includes('--notice')) {
    process.stdout.write(notice(result));
    return;
  }
  process.stdout.write(report(result));
  const jsonAt = process.argv.indexOf('--json');
  if (jsonAt > -1 && process.argv[jsonAt + 1]) {
    writeFileSync(process.argv[jsonAt + 1], `${JSON.stringify(badge(result))}\n`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
