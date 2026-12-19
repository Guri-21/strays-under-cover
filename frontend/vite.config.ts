import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Port 5173 is fixed on purpose: the deployed backend builds the links in alert emails from
// its AppUrl setting, which is http://localhost:5173 until the app is hosted.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
  worker: { format: 'es' }, // MapLibre's worker is an ES module
})
