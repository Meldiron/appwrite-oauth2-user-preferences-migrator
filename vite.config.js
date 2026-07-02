import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // node-appwrite imports fetch/FormData/File/Agent from undici (a Node-only
      // HTTP stack). Map it to native browser APIs so the server SDK runs in the
      // browser. See src/shims/undici.js.
      undici: fileURLToPath(new URL('./src/shims/undici.js', import.meta.url)),
    },
  },
  server: {
    port: 5173,
  },
})
