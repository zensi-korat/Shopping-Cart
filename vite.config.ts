/// <reference types="vitest/config" />
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
  server: {
    // The browser calls /api/... on Vite; Vite forwards it to our Express server (npm run server).
    proxy: { '/api': 'http://localhost:3001' },
  },
  test: { include: ['src/**/*.test.{ts,tsx}'] },
})
