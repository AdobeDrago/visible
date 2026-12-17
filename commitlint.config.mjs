// Conventional Commits, checked by the commit-msg hook and in CI.
export default {
  extends: ['@commitlint/config-conventional'],
  // Override case checking so punctuation, numbers and quotes cannot hide capitals.
  plugins: [{
    rules: {
      'subject-case': ({ subject }) => [
        !subject || subject === subject.toLowerCase(), 'subject must be lowercase',
      ],
    },
  }],
  rules: {
    'header-max-length': [2, 'always', 72],
    'subject-case': [2, 'always', 'lower-case'],
  },
};
