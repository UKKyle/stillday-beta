import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/stillday-beta/',
  plugins: [react(), tailwindcss(), VitePWA({
    registerType: 'prompt',
    includeAssets: ['icons/icon-192.png', 'icons/icon-512.png'],
    manifest: {
      name: 'Stillday Daily Planner', short_name: 'Stillday',
      description: 'A calm, private daily planner that works offline.',
      start_url: '/stillday-beta/', scope: '/stillday-beta/', display: 'standalone',
      background_color: '#f7f8f5', theme_color: '#276749',
      icons: [
        { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    workbox: { navigateFallback: 'index.html', globPatterns: ['**/*.{js,css,html,png,ico}'], runtimeCaching: [] },
  })],
})
