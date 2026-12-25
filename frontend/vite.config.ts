import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // 开发环境把请求转发给本地 FastAPI
    proxy: { '/api': 'http://127.0.0.1:8000' },
  },
})
