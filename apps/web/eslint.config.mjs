// @ts-check
import react from '@sijaku/eslint-config/react';

export default [
  {
    ignores: [
      'eslint.config.mjs',
      'dist/**',
      '.output/**',
      'coverage/**',
      'src/routeTree.gen.ts',
    ],
  },
  ...react,
];
