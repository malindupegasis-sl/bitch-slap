import { defineConfig } from 'vitest/config';

export default defineConfig({
  // GitHub Pages serves from /bitch-slap/ — without this the page loads blank.
  base: '/bitch-slap/',
  build: { target: 'es2020', assetsInlineLimit: 0, chunkSizeWarningLimit: 1200 },
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node' },
});
