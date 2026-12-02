import { defineConfig } from 'vite';

/**
 * Vite-Konfiguration.
 * `base: './'` sorgt dafür, dass die App sowohl auf GitHub Pages (Unterordner)
 * als auch später in einer .exe (lokale Dateien) mit relativen Pfaden läuft.
 */
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    target: 'es2020',
  },
  server: {
    port: 5173,
  },
});
