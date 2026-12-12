import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react-swc'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    target: 'esnext',
    rollupOptions: {
      // IMPORTANTE: no quitar estos manualChunks. React vive en el chunk
      // "vendor" compartido con zustand; sin la separación, Rollup genera un
      // orden de inicialización que rompe React en los lazy-chunks y el bundle
      // revienta en runtime con "useRef of null".
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router'],
          ui: ['zustand']
        }
      }
    }
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:1234',
        changeOrigin: true,
        // El backend monta sus rutas en /products, no /api/products:
        // se elimina el prefijo /api antes de reenviar la petición.
        rewrite: (path) => path.replace(/^\/api/, '')
      }
    }
  },
  // En `vite preview` (usado por los E2E) se replica el proxy de dev hacia el
  // backend: VITE_API_URL=/api + mismo origen evita depender del CORS del
  // backend desplegado. PREVIEW_API_TARGET permite apuntar a un backend local.
  preview: {
    proxy: {
      '/api': {
        target: process.env.PREVIEW_API_TARGET ?? 'https://onlygirlsccs-ecommerce-backend.vercel.app',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, '')
      }
    }
  }
})
