import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `vite build --mode artifact` : un seul fichier HTML, sans service worker (aperçu en ligne).
const pwaStub = {
  name: 'pwa-stub',
  resolveId: (id: string) => (id === 'virtual:pwa-register' ? '\0pwa-stub' : null),
  load: (id: string) => (id === '\0pwa-stub' ? 'export const registerSW = () => () => {}' : null),
}

export default defineConfig(({ mode }) => ({
  base: './',
  build: mode === 'artifact' ? { outDir: 'dist-artifact' } : undefined,
  plugins: mode === 'artifact' ? [react(), tailwindcss(), pwaStub, viteSingleFile()] : [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Mon Argent',
        short_name: 'Mon Argent',
        description: 'Gestion d’argent perso, simple et hors ligne',
        lang: 'fr',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0b0f17',
        theme_color: '#0b0f17',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,mjs,css,html,svg,png,woff2}'], maximumFileSizeToCacheInBytes: 3 * 1024 * 1024 },
    }),
  ],
}))
