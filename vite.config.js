import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Proxy API calls to the Flask backend (app.py on port 5000).
    // Keeps the browser on one origin, so no CORS setup is needed.
    proxy: {
      '/predict': 'http://127.0.0.1:5000',
      '/info': 'http://127.0.0.1:5000',
    },
  },
})
