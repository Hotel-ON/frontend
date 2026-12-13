import { defineConfig, loadEnv } from 'vite'
import { install } from './local/hotel-api.js'
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'HOTEL_')
  const configure = (server) => {
    install(server, env)
  }
  return {
    server: {
      watch: { ignored: ['**/.hotel-data/**', '**/.hallmark/**'] },
      fs: { deny: ['**/.hotel-data/**', '**/.env*', '**/.git/**', '**/local/**'] },
    },
    plugins: [{ name: 'hotel-local', configureServer: configure, configurePreviewServer: configure }],
    build: { assetsInlineLimit: 0 },
  }
})
