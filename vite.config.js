import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
    },
  },
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/api/invoke-llm': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/api/schedule': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/api/task-breakdown': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/api/tasks': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/api/schedule-blocks': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/api/health': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
})
