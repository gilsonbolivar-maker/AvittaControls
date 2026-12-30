import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves this project at /AvittaControls/, not at the domain root.
// base, manifest.id/start_url/scope and icon paths must all agree on that prefix,
// or the installed PWA opens to a 404 instead of the app.
const BASE_PATH = '/AvittaControls/';

const pkg = JSON.parse(
  fs.readFileSync(path.resolve(import.meta.dirname, 'package.json'), 'utf-8')
) as { version: string };

export default defineConfig(() => {
  return {
    base: BASE_PATH,
    publicDir: "web-static",
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png'],
        manifest: {
          id: BASE_PATH,
          name: 'AVITTA',
          short_name: 'AVITTA',
          description: 'Sua decisão. Sua ação. Espaço acolhedor de disciplina pessoal com Modo Avião.',
          theme_color: '#111111',
          background_color: '#111111',
          display: 'standalone',
          orientation: 'portrait',
          start_url: BASE_PATH,
          scope: BASE_PATH,
          lang: 'pt-BR',
          icons: [
            {
              src: `${BASE_PATH}pwa-192x192.png`,
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${BASE_PATH}pwa-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${BASE_PATH}pwa-maskable-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,jpg,jpeg,svg,woff,woff2}'],
          // Avisos com o app fechado (Web Push): ver web-static/push-sw.js
          importScripts: ['push-sw.js'],
          globIgnores: ['ecossistema/**', '**/ping.txt', '**/push-sw.js'],
          navigateFallbackDenylist: [/[/]AvittaControls[/]ecossistema([/]|$)/, /\/ping\.txt/],
          runtimeCaching: [
            {
              urlPattern: ({ url }) => url.pathname.endsWith('/ping.txt'),
              handler: 'NetworkOnly',
            },
          ],
        },
        devOptions: {
          enabled: false,
          type: 'module',
        },
      }),
    ],
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
