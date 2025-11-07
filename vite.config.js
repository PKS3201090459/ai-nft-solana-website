import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // --- ДОБАВЬТЕ ЭТУ ЧАСТЬ ---
  // Это нужно для Umi, чтобы в браузере работали buffer
  define: {
    'process.env.BROWSER': true,
    'global': 'globalThis'
  },
  resolve: {
    alias: {
      buffer: "buffer/",
    }
  }
  // --- КОНЕЦ НОВОЙ ЧАСТИ ---
})
