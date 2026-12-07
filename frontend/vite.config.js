import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true, // открыть сайт для других устройств в Wi-Fi (телефон)
    allowedHosts: ['.trycloudflare.com', '.lhr.life'], // и для адресов туннеля Cloudflare
    proxy: {
      '/api': 'http://127.0.0.1:8000', // запросы к API Vite перешлёт нашему серверу
    },
  },
})