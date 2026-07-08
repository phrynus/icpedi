import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';
import obfuscator from 'rollup-plugin-obfuscator';
import { resolve } from 'path';

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: {
      bytecode: true,
      rollupOptions: {
        external: ['mysql2'],
      },
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      bytecode: true,
    },
  },
  renderer: {
    plugins: [vue(), tailwindcss()],
    resolve: {
      alias: {
        '@': resolve(__dirname, 'src/renderer'),
      },
    },
    build: {
      minify: 'terser',
      terserOptions: {
        compress: { drop_console: true, drop_debugger: true },
        mangle: { toplevel: true },
        format: { comments: false },
      },
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('element-plus')) return 'element-plus';
              if (id.includes('vue') || id.includes('pinia') || id.includes('vue-router') || id.includes('@vue'))
                return 'vue-vendor';
              return 'vendor';
            }
          },
        },
        plugins: [
          obfuscator({
            compact: true,
            stringArray: true,
            stringArrayThreshold: 0.5,
            deadCodeInjection: false,
            controlFlowFlattening: false,
            numbersToExpressions: true,
            simplify: true,
            splitStrings: true,
            splitStringsChunkLength: 10,
            transformObjectKeys: true,
            unicodeEscapeSequence: false,
            exclude: [/element-plus/, /vue-vendor/, /vendor/],
          }),
        ],
      },
    },
  },
});
