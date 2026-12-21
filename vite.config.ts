import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { MybuddyEngine } from './src/engine/engine.ts'
import { createEngineApiMiddleware } from './server/engineApi.ts'
import { OllamaProvider } from './server/ollamaProvider.ts'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'mybuddy-development-engine-api',
      configureServer(server) {
        const env = loadEnv(
          server.config.mode,
          server.config.root,
          'OLLAMA_',
        )
        const engine = new MybuddyEngine(
          new OllamaProvider({
            baseUrl: env.OLLAMA_BASE_URL,
            model: env.OLLAMA_MODEL,
          }),
        )
        server.middlewares.use(createEngineApiMiddleware(engine))
      },
    },
  ],
  server: {
    host: '127.0.0.1',
  },
})
