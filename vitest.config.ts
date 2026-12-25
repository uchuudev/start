import path from 'node:path';

import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src')
    }
  },
  test: {
    include: ['server/**/*.test.ts', 'src/**/*.test.ts', 'scripts/**/*.test.ts'],
    environment: 'node',
    // By default Vitest leaves one CPU unused, which on CI's two means one test file at a time.
    maxWorkers: process.env.CI ? 2 : undefined,
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true
  }
});
