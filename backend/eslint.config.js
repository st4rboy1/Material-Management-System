const js = require('@eslint/js');
const security = require('eslint-plugin-security');

module.exports = [
  {
    ignores: ['node_modules/', 'coverage/', 'src/__tests__/'],
  },
  {
    files: ['src/**/*.js'],
    languageOptions: {
      ecmaVersion: 2021,
      sourceType: 'commonjs',
      globals: {
        // Node.js globals
        process: 'readonly',
        console: 'readonly',
        Buffer: 'readonly',
        URL: 'readonly',
        __dirname: 'readonly',
        __filename: 'readonly',
        setImmediate: 'readonly',
        setInterval: 'readonly',
        setTimeout: 'readonly',
        clearImmediate: 'readonly',
        clearInterval: 'readonly',
        clearTimeout: 'readonly',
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
      eqeqeq: ['error', 'always'],
    },
  },
];
