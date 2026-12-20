import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    headers: { 'Cross-Origin-Opener-Policy': 'same-origin-allow-popups' },
    proxy: { '/api': process.env.CINESENSE_DEV_BACKEND || 'http://127.0.0.1:8000' },
  },
})
