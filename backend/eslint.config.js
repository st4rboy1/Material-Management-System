import js from '@eslint/js';
import security from 'eslint-plugin-security';

export default [
  {
    ignores: ['node_modules/', 'coverage/', 'src/__tests__/'],
  },
  {
    files: ['src/**/*.js'],
    languageOptions: {
      ecmaVersion: 2021,
      sourceType: 'commonjs',
      globals: {
        node: true,
      },
    },
    plugins: {
      security,
    },
    rules: {
      ...js.configs.recommended.rules,
      ...security.configs['recommended-legacy'].rules,

      // ── Security rules (from eslint-plugin-security) ─────────────────────
      'security/detect-non-literal-regexp': 'warn',
      'security/detect-non-literal-require': 'error',
      'security/detect-non-literal-fs-filename': 'warn',
      'security/detect-object-injection': 'warn',
      'security/detect-eval-with-expression': 'error',
      'security/detect-possible-timing-attacks': 'warn',

      // ── General best practices ────────────────────────────────────────────
      'no-console': 'warn',
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_|^next$' }],
      'eqeqeq': ['error', 'always'],
    },
  },
];
