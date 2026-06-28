import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Served from https://c3d-gg.github.io/tnl-tracker/ , so assets must resolve
// under the project-pages subpath.
export default defineConfig({
  base: '/tnl-tracker/',
  plugins: [react()],
})
