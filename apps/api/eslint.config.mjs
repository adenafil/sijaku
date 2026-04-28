// @ts-check
import nest from '@sijaku/eslint-config/nest';

export default [
  {
    ignores: ['eslint.config.mjs', 'dist/**', 'coverage/**'],
  },
  ...nest,
];
