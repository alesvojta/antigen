import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';

export default defineConfig({
  // Relative base so the build works on the GitHub Pages sub-path.
  base: './',
  plugins: [preact()],
  // One script file: Pixi's renderer would otherwise load separately under a name that changes with every
  // deploy, and a page kept from the previous one (a game on the Home Screen) would run without a battlefield.
  build: { rolldownOptions: { output: { codeSplitting: false } } },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
