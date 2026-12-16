const ids = (names) => names.map((name) => `\`${name}\``).join(', ') || '—';

function evidenceLink(label, url) {
  const text = label.replace(/\s+/g, ' ').replace(/&/g, '&amp;')
    .replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/[\\`*_[\]|]/g, '\\$&');
  return `[${text}](<${url.replace(/[<>\s|]/g, encodeURIComponent)}>)`;
}

export default function renderSummary(report) {
  const {
    branch, commit, categories, routes, editorial, coverage,
  } = report;
  const timing = (ms) => (Number.isFinite(ms) && ms > 0 ? `${Math.round(ms)} ms` : 'Unavailable');
  const lines = [
    `## DragoScore ${report.score}/${report.scoreMaximum}`,
    '',
    `Audited \`${branch}@${commit.slice(0, 12)}\` on ${report.preview} against ${report.reference}. Production comparisons completed on ${coverage.desktop}/${coverage.total} desktop and ${coverage.mobile}/${coverage.total} mobile routes.`,
    ...(coverage.desktop < coverage.total || coverage.mobile < coverage.total
      ? ['The `*` on the badge means some production comparisons were unavailable.'] : []),
    ...(report.editorialMatching === null ? ['The 5 editorial points are unavailable. The subtotal covers EDS capability and page demonstration.'] : []),
    '',
    '| Component | Points earned | Available |',
    '| --- | ---: | ---: |',
    `| EDS capability | ${report.edsCapability} | 90 |`,
    `| Page demonstration | ${report.pageDemonstration} | 5 |`,
    `| Editorial matching | ${report.editorialMatching ?? 'Unavailable'} | 5 |`,
    '',
    '### EDS preview measurements',
    '',
    'Page load times use Chromium navigation loadEventEnd. Mobile uses the same network as desktop.',
    '',
    '| Route | Desktop (1440px) | Mobile (390px) | Fits mobile |',
    '| --- | ---: | ---: | --- |',
    ...routes.map(({ route, candidate, mobile }) => {
      const link = evidenceLink(route, candidate.url);
      const fit = { true: 'Yes', false: 'No' }[mobile.fits] || 'Unavailable';
      return `| ${link} | ${timing(candidate.loadMs)} | ${timing(mobile.loadMs)} | ${fit} |`;
    }),
    '',
    '### Category scores',
    '',
    report.rubric || 'DragoScore',
    '',
    'Expand a category to see the evidence. Each check has equal weight within its category and is scored against its own maximum.',
    `[How to supply and verify evidence](https://github.com/AdobeDrago/visible/blob/${report.scorerCommit || commit}/tools/lint/dragoscore/EVIDENCE.md)`,
    '',
  ];
  categories.forEach((category) => {
    lines.push(
      `<details><summary>${category.name} (${category.points}/${category.weight} points)</summary>`,
      '',
      '| Check | Rating | Evidence |',
      '| --- | ---: | --- |',
    );
    category.checks.forEach(({
      name, rating, maximum = 4, evidence,
    }) => {
      lines.push(`| ${name} | ${rating}/${maximum} | ${evidence.join(' · ') || 'No verified evidence'} |`);
    });
    lines.push('', '</details>', '');
  });
  if (report.libraryCoverage) {
    lines.push(
      '### Block and template library coverage',
      '',
      '| Library | Listed / implemented | Listed in the library | Without a verified listing |',
      '| --- | ---: | --- | --- |',
    );
    Object.entries(report.libraryCoverage).forEach(([kind, { listed, total, unlisted }]) => {
      lines.push(`| ${kind} | ${listed.length}/${total} | ${ids(listed)} | ${ids(unlisted)} |`);
    });
    lines.push('');
    const sheets = [...(report.blockLibraries || []), ...(report.templateLibraries || [])];
    if (sheets.length) {
      lines.push(
        '<details><summary>Library sheets and template starters checked</summary>',
        '',
        '| EDS sheet | HTTP | Nonempty rows |',
        '| --- | --- | ---: |',
      );
      sheets.forEach((sheet) => {
        const link = evidenceLink(sheet.url.replace(report.preview, ''), sheet.url);
        const status = [sheet.status ?? 'No response', sheet.error].filter(Boolean).join(' · ');
        lines.push(`| ${link} | ${status} | ${sheet.entries} |`);
      });
      const starters = new Set();
      (report.templateLibraries || []).flatMap((sheet) => sheet.rows || []).forEach((row) => {
        if (!row.starter) return;
        const { previewUrl, status, templateIds } = row.starter;
        const link = evidenceLink(row.name || 'Starter preview', previewUrl);
        const result = [status ?? 'No response', row.starter.error].filter(Boolean).join(' · ');
        starters.add(`| ${link} | ${result} | ${ids(templateIds)} |`);
      });
      if (starters.size) {
        lines.push(
          '',
          '| Starter preview | HTTP | Template IDs from page metadata |',
          '| --- | --- | --- |',
          ...starters,
        );
      }
      lines.push('', '</details>', '');
    }
  }
  const unavailable = routes.filter((page) => Object.keys(page.unavailable || {}).length);
  if (unavailable.length) {
    const reason = (message) => message?.match(/^HTTP \d{3}/)?.[0] || (message ? 'Unavailable' : 'OK');
    lines.push(
      '### Production references unavailable',
      '',
      'Only measured routes count toward production comparisons. The JSON report includes the requested and final URLs for HTTP errors.',
      '',
      '| Route | Production desktop | Production mobile |',
      '| --- | --- | --- |',
      ...unavailable.map((page) => `| \`${page.route}\` | ${reason(page.unavailable.desktop)} | ${reason(page.unavailable.mobile)} |`),
      '',
    );
  }
  lines.push(
    '### Editorial matching by route',
    '',
    'Editorial matching uses the desktop routes with a production reference. Matching headings account for 2 points and matching three-word phrases account for 3.',
    '',
    '| Route | Production H1/H2 headings matched | Production phrases matched |',
    '| --- | ---: | ---: |',
    ...routes.map(({ route, editorial: page }) => (page
      ? `| \`${route}\` | ${page.headingsMatched}/${page.headingsTotal} | ${page.phrasesMatched}/${page.phrasesTotal} |`
      : `| \`${route}\` | Unavailable | Unavailable |`)),
    ...(coverage.desktop ? [`| **Compared routes** | ${editorial.headingsMatched}/${editorial.headingsTotal} | ${editorial.phrasesMatched}/${editorial.phrasesTotal} |`] : []),
    '',
  );
  return lines.join('\n');
}
