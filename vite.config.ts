import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'icons/*.png',
        'assets/pets/*.webp',
        'assets/rooms/*.webp',
        'assets/items/*.webp',
        'assets/audio/*.ogg',
        'assets/audio/*.m4a',
      ],
      manifest: {
        name: 'FoodyPet 食光萌寵',
        short_name: 'FoodyPet',
        description: '療癒系 AI 飲食陪伴與協同養成 PWA — 寵物吃得好不好，就是你吃得好不好。',
        theme_color: '#FDF8F2',
        background_color: '#FDF8F2',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        lang: 'zh-TW',
        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
        shortcuts: [
          {
            name: '一鍵拍照餵食',
            short_name: '拍照餵食',
            description: '直接開啟相機記錄餐點並餵食寵物',
            url: '/?action=camera',
            icons: [
              {
                src: '/icons/icon-192.png',
                sizes: '192x192',
                type: 'image/png',
              },
            ],
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,ogg,m4a}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
  },
});
