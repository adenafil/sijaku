import { defineConfig, loadEnv, type PluginOption } from 'vite'
import { devtools } from '@tanstack/devtools-vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import viteTsConfigPaths from 'vite-tsconfig-paths'
import { fileURLToPath, URL } from 'url'

import tailwindcss from '@tailwindcss/vite'
import { nitro } from 'nitro/vite'

const config = defineConfig(({ mode }) => {
  const isTest = mode === 'test' || process.env.VITEST === 'true'
  const env = loadEnv(mode, process.cwd(), '')
  const apiProxyTarget =
    env.VITE_DEV_API_PROXY_TARGET || env.VITE_API_URL || 'http://localhost:3000'

  const plugins: PluginOption[] = [
    viteTsConfigPaths({
      projects: ['./tsconfig.json'],
    }),
  ]

  if (!isTest) {
    plugins.unshift(devtools(), nitro())
    plugins.push(tailwindcss(), tanstackStart(), viteReact())
  } else {
    plugins.push(viteReact())
  }

  return {
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      proxy: {
        '/api': {
          target: apiProxyTarget,
          changeOrigin: false,
          cookieDomainRewrite: '',
        },
        '/public/timetable': {
          target: apiProxyTarget,
          changeOrigin: false,
        },
      },
    },
    plugins,
    test: {
      passWithNoTests: true,
      setupFiles: ['./src/test/setup.ts'],
    },
  }
})

export default config
