const { defineConfig } = require('eslint/config');
const js = require('@eslint/js');
const ts = require('typescript-eslint');
const hooks = require('eslint-plugin-react-hooks');

module.exports = defineConfig([
  { ignores: ['dist/**', '.expo/**', 'expo-env.d.ts', 'nativewind-env.d.ts'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ts.configs.recommended, hooks.configs.flat.recommended],
    rules: { '@typescript-eslint/no-require-imports': ['error', { allow: ['[.](png|jpg|ttf|mp3)$', '^nativewind/preset$'] }] },
  },
  {
    files: ['*.config.js'],
    languageOptions: { sourceType: 'commonjs', globals: { __dirname: 'readonly' } },
    extends: [js.configs.recommended],
  },
]);
