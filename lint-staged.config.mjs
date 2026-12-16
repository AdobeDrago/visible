import { ESLint } from 'eslint';

export default {
  '*.{js,mjs}': {
    title: 'ESLint (zero warnings and no unused directives)',
    async task(files, { log }) {
      // ESLint 8 warns on explicitly passed ignored files. Use the same ignore
      // rules as CI without suppressing any warnings from source files.
      const eslint = new ESLint({ reportUnusedDisableDirectives: 'error' });
      const ignored = await Promise.all(files.map((file) => eslint.isPathIgnored(file)));
      const paths = files.filter((_, i) => !ignored[i]);
      if (!paths.length) return;
      const results = await eslint.lintFiles(paths);
      if (results.some((result) => result.errorCount || result.warningCount)) {
        log((await eslint.loadFormatter()).format(results));
        throw Error('Staged JavaScript failed ESLint');
      }
    },
  },
  '*.css': 'stylelint --max-warnings 0 --report-needless-disables --report-invalid-scope-disables',
};
