import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Configuración de Vite para el frontend React de Prometeo.
 *
 * El proxy redirige las peticiones `/api/*` al backend FastAPI (puerto 8001)
 * para evitar errores de CORS durante el desarrollo. En producción las
 * peticiones irían directamente al servidor o a través de un reverse proxy.
 */
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8001',
        changeOrigin: true,
      },
    },
  },
})
