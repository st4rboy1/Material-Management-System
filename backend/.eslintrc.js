'use strict';

module.exports = {
  env: {
    node: true,
    es2021: true,
  },
  plugins: ['security'],
  extends: [
    'eslint:recommended',
    'plugin:security/recommended-legacy',
  ],
  parserOptions: {
    ecmaVersion: 2021,
    sourceType: 'commonjs',
  },
  rules: {
    // ── Security rules (from eslint-plugin-security) ─────────────────────
    // All rules are enabled via the recommended preset above.
    // Tune individual rules below if needed.

    // Disallow non-literal regexp (prevents ReDoS)
    'security/detect-non-literal-regexp': 'warn',
    // Disallow require() with non-literal arguments
    'security/detect-non-literal-require': 'error',
    // Disallow fs operations with non-literal paths
    'security/detect-non-literal-fs-filename': 'warn',
    // Disallow object injection (bracket access with variable key)
    'security/detect-object-injection': 'warn',
    // Disallow eval-like patterns
    'security/detect-eval-with-expression': 'error',
    // Disallow weak pseudo-random (use crypto.randomBytes instead of Math.random)
    'security/detect-possible-timing-attacks': 'warn',

    // ── General best practices ────────────────────────────────────────────
    'no-console': 'warn',
    'no-unused-vars': ['warn', { argsIgnorePattern: '^_|^next$' }],
    'eqeqeq': ['error', 'always'],
  },
  ignorePatterns: [
    'node_modules/',
    'coverage/',
    'src/__tests__/',   // test files have intentional patterns that may trigger rules
  ],
};
