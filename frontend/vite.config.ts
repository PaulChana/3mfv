import {defineConfig} from 'vite';
import {sveltekit} from '@sveltejs/kit/vite';
import {readFileSync} from 'node:fs';
import {bundledPackages} from './scripts/bundledPackagesPlugin.ts';

const {version} = JSON.parse(readFileSync('./package.json', 'utf8'));
const {productName} = JSON.parse(
  readFileSync('./src-tauri/tauri.conf.json', 'utf8')
);

export default defineConfig({
  plugins: [sveltekit(), bundledPackages()],
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __APP_NAME__: JSON.stringify(productName),
  },
  build: {
    sourcemap: true,
  },
  clearScreen: false,
  server: {
    port: 5175,
    strictPort: true,
    watch: {
      ignored: ['**/src-tauri/**'],
    },
  },
});
