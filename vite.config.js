import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import { visualizer } from 'rollup-plugin-visualizer'

const isReport = process.env.REPORT === 'true'

export default defineConfig({
  plugins: [
    react(),
    ...(isReport ? [visualizer({ open: false, gzipSize: true, brotliSize: true })] : []),
  ],
  base: "/",
  // Phones from roughly 2019 onwards.
  build: { target: ['es2019', 'chrome70', 'safari13', 'firefox68'], cssTarget: ['chrome70', 'safari13', 'firefox68'] }
})
