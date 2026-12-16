import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  badge, grade, notice, report, scoreBlocks,
} from './standards-score.mjs';

function site(t, files) {
  const root = mkdtempSync(join(tmpdir(), 'drago-standards-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  Object.entries(files).forEach(([file, text]) => {
    const dir = join(root, 'blocks', file.split('/')[0]);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(root, 'blocks', file), text);
  });
  return root;
}

test('each rule scores applicable blocks once, independent of its finding count', (t) => {
  const result = scoreBlocks(site(t, {
    'cards/cards.css': '.cards { color: var(--text); margin: 1rem; }',
    'cards/cards.js': "import './helper.js'; export default async function decorate() {}",
    'cards/metadata.json': '{}',
    'cards/README.md': 'Cards',
    'tabs-plan-pricing/tabs-plan-pricing.css': '.tabs-plan-pricing#id, body { color: red ! important; background: #fff; padding: 8px; }',
    'tabs-plan-pricing/tabs-plan-pricing.js': "// export default function decorate() {}\nimport('./helper');",
    'tabs-plan-pricing/extra.js': '',
    'hero/hero.css': '.hero-wrapper .hero:is(h1, h2) { min-height: 300px; margin: -2px; }',
  }));
  assert.deepEqual(result.rules.map((r) => [r.rule, r.weight, r.passing, r.total]), [
    ['no-hardcoded-color', 3, 2, 3],
    ['block-scope', 3, 2, 3],
    ['no-important-or-id', 2, 2, 3],
    ['rem-sizing', 2, 2, 3],
    ['default-decorate', 2, 1, 2],
    ['js-import-extensions', 1, 1, 2],
    ['block-files', 1, 2, 3],
  ]);
  assert.equal(result.score, 63);
  assert.equal(result.grade, 'D');
  const { findings } = result.results[2];
  assert.equal(findings.filter((f) => f.rule === 'no-important-or-id').length, 2);
  assert.equal(findings.filter((f) => f.rule === 'no-hardcoded-color').length, 2);
  assert.equal(findings.find((f) => f.rule === 'js-import-extensions').line, 2);
  assert.match(report(result), /blocks\/tabs-plan-pricing\/extra\.js:1/);
  assert.match(notice(result), /^::notice title=Drago standards%3A 63%25 \(D\)::9 findings in 3 blocks/);
});

test('only explicit comments with reasons allow a finding on this line or the next', (t) => {
  const result = scoreBlocks(site(t, {
    'cards/cards.css': `.cards {
  /* drago-allow no-hardcoded-color, rem-sizing -- fixed brand mark */
  color: rgb(0 0 0); width: 40px;
  color: #123;
  margin: 6px; /* drago-allow rem-sizing -- */
  content: "drago-allow no-hardcoded-color -- not a comment";
  background: #fff;
}`,
    'cards/cards.js': `import '/cdn/module'; // drago-allow js-import-extensions -- CDN route
export default function decorate() {}`,
  }));
  assert.deepEqual(result.results[0].findings.map((f) => [f.line, f.allowed]), [
    [3, true], [3, true], [4, false], [5, false], [7, false], [1, true],
  ]);
  assert.match(report(result), /3 findings, 3 allowed with a reason/);
  assert.equal(result.rules.find((r) => r.rule === 'js-import-extensions').passing, 1);
});

test('scoped Visible selectors, data URLs and animation keyframes do not leak findings', (t) => {
  const result = scoreBlocks(site(t, {
    'header/header.css': 'header nav [href="#menu"] { top: 2px; } @keyframes slide { from { opacity: 0; } }',
    'footer/footer.css': '@media (width >= 900px) { footer a { max-width: 80px; } }',
    'cards-link-tile/cards-link-tile.css': `.cards-link-tile-container .cards-link-tile {
  mask: url("data:image/svg+xml;utf8,<svg fill='#fff'/>");
  color: var(--link-color);
}`,
  }));
  assert.equal(result.score, 100);
  assert.deepEqual(badge(result), {
    schemaVersion: 1, label: 'Drago | Standards', message: '100% A', color: 'brightgreen',
  });
});

test('grade thresholds and a missing block inventory cannot award an empty site full marks', (t) => {
  assert.deepEqual([90, 89, 80, 79, 70, 69, 60, 59].map(grade), ['A', 'B', 'B', 'C', 'C', 'D', 'D', 'F']);
  assert.equal(scoreBlocks(site(t, {})).score, 0);
});

test('failing grades produce a successful report, a notice and a Shields endpoint file', (t) => {
  const cwd = site(t, {
    'hero/hero.css': '#page { color: white; width: 18px; }',
    'hero/hero.js': '',
  });
  const script = fileURLToPath(new URL('./standards-score.mjs', import.meta.url));
  const run = (...args) => execFileSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' });
  const output = join(cwd, 'standards.json');
  const result = scoreBlocks(cwd);
  assert.equal(result.grade, 'F');
  assert.equal(run('--json', output), report(result));
  assert.deepEqual(JSON.parse(readFileSync(output)), badge(result));
  assert.equal(run('--notice'), notice(result));
});
