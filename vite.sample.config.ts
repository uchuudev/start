import path from 'node:path';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

import { sampleApiPlugin } from './scripts/sample/api';

/** `bun run dev:sample`: the page with made-up data. Unlike `vite.config.ts` it never loads `.env`. */
export default defineConfig({
  plugins: [react(), tailwindcss(), sampleApiPlugin()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } }
});
