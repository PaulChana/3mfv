import {writable} from 'svelte/store';
import {getCurrentWindow} from '@tauri-apps/api/window';

export const windowFocused = writable<boolean>(true);

let initialized = false;

export async function initWindowFocusTracking(): Promise<void> {
  if (initialized) return;
  initialized = true;

  if (typeof window === 'undefined') return;

  try {
    const appWindow = getCurrentWindow();
    const focused = await appWindow.isFocused();
    windowFocused.set(focused);
    await appWindow.onFocusChanged(({payload}) => {
      windowFocused.set(payload);
    });
  } catch (err) {
    console.error('[WindowFocusStore] failed to initialise', err);
  }
}
