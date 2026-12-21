import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';

export default defineConfig({
  // Relative base so the build works on itch.io and GitHub Pages sub-paths.
  base: './',
  plugins: [preact()],
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
