import {describe, expect, it} from 'vitest';
import {get} from 'svelte/store';
import {
  lastFolder,
  loadPreferences,
  setLastFolder,
} from '$lib/stores/PreferencesStore';

describe('persistence', () => {
  it('remembers the last folder', async () => {
    await setLastFolder('/Users/me/Prints');
    lastFolder.set(null);

    await loadPreferences();

    expect(get(lastFolder)).toBe('/Users/me/Prints');
  });
});
