// @ts-check
import node from '@sijaku/eslint-config/node';

export default [
  {
    ignores: ['eslint.config.mjs', 'dist/**', 'coverage/**'],
  },
  ...node,
];
