// @ts-check
import tseslint from 'typescript-eslint';
import node from '@sijaku/eslint-config/node';
import react from '@sijaku/eslint-config/react';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/.output/**',
      '**/coverage/**',
      '**/node_modules/**',
      'apps/api/**',
    ],
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    extends: react,
  },
  {
    files: ['apps/worker/**/*.ts', 'packages/database/**/*.ts', '*.ts'],
    extends: node,
  },
);
