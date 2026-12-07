import {defineConfig} from 'vitest/config';
import {sveltekit} from '@sveltejs/kit/vite';
import {readFileSync} from 'node:fs';

const {version} = JSON.parse(readFileSync('./package.json', 'utf8'));
const {productName} = JSON.parse(
  readFileSync('./src-tauri/tauri.conf.json', 'utf8')
);

export default defineConfig({
  plugins: [sveltekit()],
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __APP_NAME__: JSON.stringify(productName),
  },
  test: {
    watch: false,
    environment: 'jsdom',
    globals: true,
    include: ['tests/**/*.{test,spec}.{js,ts}', 'src/**/*.{test,spec}.{js,ts}'],
    exclude: ['tests/components/**', 'tests/e2e/**'],
    expect: {requireAssertions: true},
    setupFiles: ['./tests/setup.ts'],
  },
});
