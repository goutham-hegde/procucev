import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const backend = 'http://localhost:8085'

export default defineConfig({
  plugins: [react()],
  // the production build is served by Spring Boot
  build: { outDir: '../backend/src/main/resources/static', emptyOutDir: true },
  server: {
    proxy: {
      '/api': backend,
      '/ws': { target: backend, ws: true },
    },
  },
})
