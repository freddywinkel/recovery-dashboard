import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import type { PluginOption } from "vite"
import { VitePWA } from "vite-plugin-pwa"

// pnpm resolves two peer-instances of vite: the root one (with terser, pulled in via
// vite-plugin-pwa -> workbox-build -> @rollup/plugin-terser) and @vitejs/plugin-react's
// (without terser). Their `Plugin` types are structurally incompatible to tsc although
// identical at runtime, so the mixed plugin array is cast once here (type-only).
// If `dedupe-peer-dependents=true` is ever set in pnpm-workspace.yaml and the lockfile
// re-resolved, this cast can be dropped.
const plugins = [
  react(),
  ...VitePWA({
    registerType: 'prompt',
    injectRegister: 'auto',
    workbox: {
      globPatterns: ['**/*.{js,css,html,json,png,svg}'],
      navigateFallback: 'index.html',
      cleanupOutdatedCaches: true,
      clientsClaim: true,
      skipWaiting: false,
    },
    manifest: {
      name: 'Recover — Health Recovery',
      short_name: 'Recover',
      description: 'Track and visualize your health recovery progress.',
      theme_color: '#09090b',
      background_color: '#09090b',
      display: 'standalone',
      orientation: 'portrait',
      start_url: './',
      scope: './',
      icons: [
        {
          src: 'icons/icon-192.png',
          sizes: '192x192',
          type: 'image/png',
        },
        {
          src: 'icons/icon-512.png',
          sizes: '512x512',
          type: 'image/png',
        },
        {
          src: 'icons/icon-maskable-512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    },
  }),
] as unknown as PluginOption[]

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins,
  // No hardcoded host/port: `npm run dev -- --host --port <n>` CLI args apply.
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
