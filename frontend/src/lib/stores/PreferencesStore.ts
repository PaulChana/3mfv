import {writable} from 'svelte/store';
import {LazyStore} from '@tauri-apps/plugin-store';

export const lastFolder = writable<string | null>(null);

let storeFactory: () => LazyStore = () => {
  if (typeof window === 'undefined') {
    throw new Error('LazyStore used outside browser');
  }
  return new LazyStore('preferences.json');
};

export function setPreferencesStoreFactory(factory: () => LazyStore) {
  storeFactory = factory;
}

async function persist(key: string, value: unknown): Promise<void> {
  const store = storeFactory();
  await store.set(key, value);
  await store.save();
}

export async function loadPreferences(): Promise<void> {
  try {
    const folder = await storeFactory().get<unknown>('last-folder');
    lastFolder.set(typeof folder === 'string' ? folder : null);
  } catch (error) {
    console.error('Failed to load preferences:', error);
  }
}

export async function setLastFolder(value: string): Promise<void> {
  lastFolder.set(value);
  await persist('last-folder', value);
}
