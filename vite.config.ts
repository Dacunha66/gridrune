/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { swAssetList } from './scripts/sw-asset-list.mjs';

// "single" mode bundles the whole game into one HTML file for the hosted preview (no service worker there).
// swAssetList: the service worker learns this release's program files and removes older saved ones (public/sw.js).
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'single' ? [react(), viteSingleFile()] : [react(), swAssetList()],
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist' },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
}));
