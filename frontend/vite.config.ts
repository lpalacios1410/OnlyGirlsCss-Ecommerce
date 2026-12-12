import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react-swc'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    target: 'esnext',
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router'],
          ui: ['zustand']
        }
      }
    }
  }
  // Nota: ya no hay proxy /api ni backend local — los datos viajan directo a
  // Supabase (frontend/src/lib/{api,supabase}.ts con VITE_SUPABASE_* de
  // frontend/.env). Los E2E corren contra `vite preview` leyendo el catálogo
  // público real.
})
