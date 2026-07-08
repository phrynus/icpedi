import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import vue from '@vitejs/plugin-vue'
import obfuscator from 'vite-plugin-bundle-obfuscator'

export default defineConfig({
  main: {
    build: {}
  },
  preload: {
    build: {}
  },
  renderer: {
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src')
      }
    },
    plugins: [vue(), obfuscator()]
  }
})
