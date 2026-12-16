import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages project site: https://hyunjin174.github.io/quote-merge-pro/
export default defineConfig({
  base: '/quote-merge-pro/',
  plugins: [react()],
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 1200
  }
})
