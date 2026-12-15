import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
// Share mode (opt-in): TELAQUA_SHARE_TUNNEL=true lets a Cloudflare quick link
// (*.trycloudflare.com) open the admin, and forwards /api to the backend so the
// browser only ever talks to one address. Off by default.
const shareTunnel = process.env.TELAQUA_SHARE_TUNNEL === 'true'
const shareServer = shareTunnel ? {
  allowedHosts: ['.trycloudflare.com'],
  hmr: false,
  proxy: {
    '/api': { target: process.env.SHARE_API_TARGET || 'http://api:3000', changeOrigin: true },
  },
} : {}

export default defineConfig({
  plugins: [react()],
  server: process.env.TELAQUA_SANDBOX === 'true' ? {
    ...shareServer,
    headers: {
      'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: http://localhost:5500 http://127.0.0.1:5500; font-src 'self' data:; connect-src 'self' http://localhost:3000 http://127.0.0.1:3000 http://localhost:5500 http://127.0.0.1:5500 ws://localhost:5173 ws://127.0.0.1:5173; object-src 'none'; frame-src 'none'; base-uri 'self'; form-action 'self'",
    },
  } : (shareTunnel ? shareServer : undefined),
})
