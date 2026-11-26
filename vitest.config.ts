import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config'

process.env.TZ = 'Europe/Berlin'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      include: ['src/**/*.test.ts'],
      environment: 'happy-dom',
      setupFiles: ['src/test/setup.ts'],
      env: {
        VITE_SUPABASE_URL: 'http://localhost:54321',
        VITE_SUPABASE_PUBLISHABLE_KEY: 'test-key',
      },
      coverage: {
        provider: 'v8',
        reporter: ['text', 'html'],
        include: ['src/**/*.{ts,vue}'],
        exclude: ['src/components/ui/**', 'src/types/**', 'src/test/**', 'src/**/*.test.ts'],
      },
    },
  }),
)
