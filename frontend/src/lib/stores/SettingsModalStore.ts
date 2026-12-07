import {writable} from 'svelte/store';

export type SettingsTab = 'general' | 'theme' | 'models';

export const settingsVisible = writable(false);
export const settingsTab = writable<SettingsTab>('general');

export function showSettings(tab: SettingsTab = 'general') {
  settingsTab.set(tab);
  settingsVisible.set(true);
}

export function hideSettings() {
  settingsVisible.set(false);
}
