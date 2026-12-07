import adapter from '@sveltejs/adapter-static';
import {vitePreprocess} from '@sveltejs/vite-plugin-svelte';

export default {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter({
      pages: 'dist',
      assets: 'dist',
    }),
  },
  onwarn: (warning, _handler) => {
    throw new Error(`${warning.code}: ${warning.message}`);
  },
};
