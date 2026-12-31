import { defineConfig } from 'vitest/config';

export default defineConfig({
  // GitHub Pages project site: https://origamikill.github.io/alias/
  base: '/alias/',
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
