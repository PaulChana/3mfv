import {writable} from 'svelte/store';

export const aboutVisible = writable(false);

export function showAbout() {
  aboutVisible.set(true);
}

export function hideAbout() {
  aboutVisible.set(false);
}
