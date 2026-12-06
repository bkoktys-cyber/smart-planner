import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true, // открыть сайт и для других устройств в этой Wi-Fi сети (телефон)
    proxy: {
      '/api': 'http://127.0.0.1:8000', // запросы к API Vite перешлёт нашему серверу
    },
  },
})