import { defineConfig } from 'vite'

export default defineConfig({
  server: { host: '127.0.0.1', port: 5161, strictPort: false },
  preview: { host: '127.0.0.1', port: 5162 },
  build: { outDir: 'dist', sourcemap: false },
  test: {
    environment: 'node',
    include: ['src/**/*.test.js'],
  },
})
