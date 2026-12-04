import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Caminhos relativos para hospedagem estática (GitHub Pages / itch.io).
  base: './',
  // No arquivo único de playtest (npm run build:single) as imagens vão embutidas.
  build: { assetsInlineLimit: process.env['GC_SINGLE'] ? 100_000_000 : 4096 },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
