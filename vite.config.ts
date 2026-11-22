import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // Never inline font chunks as data: URIs. Huninn ships ~110 unicode-range chunks; inlining the small ones
    // bloats the render-blocking CSS, while separate files are only fetched for characters actually on screen.
    assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined),
  },
})
