// @ts-check
import globals from 'globals';
import tseslint from 'typescript-eslint';
import base from './base.mjs';

export default tseslint.config(...base, {
  languageOptions: {
    globals: {
      ...globals.node,
      ...globals.jest,
    },
    sourceType: 'commonjs',
  },
  rules: {
    '@typescript-eslint/no-redundant-type-constituents': 'off',
    '@typescript-eslint/require-await': 'off',
  },
});
