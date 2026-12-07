import {defineConfig} from 'vitest/config';
import {svelte} from '@sveltejs/vite-plugin-svelte';
import path from 'path';
import {readFileSync} from 'node:fs';

const {version} = JSON.parse(readFileSync('./package.json', 'utf8'));
const {productName} = JSON.parse(
  readFileSync('./src-tauri/tauri.conf.json', 'utf8')
);

export default defineConfig(({mode}) => ({
  plugins: [svelte({hot: !process.env.VITEST, compilerOptions: {dev: true}})],
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __APP_NAME__: JSON.stringify(productName),
  },
  test: {
    environment: 'jsdom',
    globals: true,
    watch: false,
    css: true,
    include: ['tests/components/**/*.{test,spec}.{js,ts}'],
    setupFiles: ['./tests/setup.ts', './tests/setup.components.ts'],
  },
  resolve: {
    conditions: mode === 'test' ? ['browser'] : [],
    alias: {
      $lib: path.resolve(__dirname, './src/lib'),
    },
  },
}));
