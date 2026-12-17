module.exports = {
  root: true,
  extends: [
    'airbnb-base',
    'plugin:security/recommended-legacy',
  ],
  env: {
    browser: true,
  },
  parser: '@babel/eslint-parser',
  parserOptions: {
    allowImportExportEverywhere: true,
    sourceType: 'module',
    requireConfigFile: false,
  },
  rules: {
    'import/extensions': ['error', 'ignorePackages', { js: 'always', mjs: 'always' }],
    'linebreak-style': ['error', 'unix'], // enforce unix linebreaks
    'no-param-reassign': [2, { props: false }], // allow modifying properties of param
    'no-underscore-dangle': ['error', { allow: ['__dmRender__'] }], // DM/Scene7 dispatcher

    // Security rules
    'security/detect-object-injection': 'off',
    'security/detect-child-process': 'error',
    'security/detect-eval-with-expression': 'error',
    'security/detect-non-literal-require': 'error',
    'security/detect-new-buffer': 'error',
    'security/detect-buffer-noassert': 'error',
    'security/detect-pseudoRandomBytes': 'error',
    'security/detect-bidi-characters': 'error',
    'security/detect-invisible-characters': 'error',
    'security/detect-unsafe-regex': 'error',
    'security/detect-non-literal-regexp': 'warn',
  },
  overrides: [{
    // Node scripts for git hooks and CI; never served to the browser.
    files: ['tools/lint/**/*.mjs', '*.config.mjs'],
    env: { browser: false, node: true },
    rules: {
      'import/no-extraneous-dependencies': ['error', { devDependencies: true }],
      'security/detect-unsafe-regex': 'off',
      'security/detect-non-literal-regexp': 'off',
      'security/detect-possible-timing-attacks': 'off',
      'security/detect-non-literal-fs-filename': 'off',
    },
  }],
};
