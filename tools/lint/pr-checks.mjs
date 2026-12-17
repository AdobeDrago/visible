/*
 * Pull request check (hard gate): the description must link the branch preview, as AGENTS.md
 * requires: https://{branch}--visible--adobedrago.aem.page/{path}
 * Runs in CI on pull_request events (re-runs when the description is edited).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import lint from '@commitlint/lint';
import load from '@commitlint/load';
import { previewDomain } from './dragoscore/site.mjs';

/** EDS turns a branch name into a hostname label: lowercase, non-alphanumerics become "-". */
export function previewHost(branch) {
  const label = branch.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `${label}--${previewDomain}`;
}

/**
 * @param {string} body pull request description
 * @param {string} branch head branch name
 * @returns {string[]} problems, empty when the description has a preview link
 */
export function previewIssues(body, branch) {
  const host = previewHost(branch);
  const links = (body || '').match(/https:\/\/[^\s<>()[\]"'`]+/g) || [];
  const found = links.some((link) => {
    try {
      const url = new URL(link);
      return url.origin === `https://${host}` && !url.username && !url.password;
    } catch {
      return false;
    }
  });
  return found ? [] : [`Add a branch preview link to the PR description, e.g. https://${host}/`];
}

// Check both forms so a suffix cannot hide an empty subject or a trailing period.
export async function titleIssues(title, number) {
  if (!title?.trim() || /[\r\n]/.test(title) || !Number.isInteger(number)) {
    return ['Expected a single-line PR title and a PR number.'];
  }
  const { rules, plugins, parserPreset } = await load();
  const options = { parserOpts: parserPreset?.parserOpts, plugins, defaultIgnores: false };
  const raw = await lint(title, rules, options);
  const valid = raw.valid && !raw.warnings.length;
  const result = valid ? await lint(`${title} (#${number})`, rules, options) : raw;
  const label = valid ? `PR title including " (#${number})"` : 'PR title';
  return [...result.errors, ...result.warnings].map((issue) => `${label}: ${issue.message}`);
}

async function main() {
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  if (!event.pull_request) throw new Error('pr-checks needs a pull_request event.');
  const {
    body, head, title, number,
  } = event.pull_request;
  const issues = [...previewIssues(body, head.ref), ...await titleIssues(title, number)];
  if (issues.length) {
    process.stderr.write(`${issues.join('\n')}\n`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
