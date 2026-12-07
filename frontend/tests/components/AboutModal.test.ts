import {beforeEach, describe, expect, it, vi} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/svelte';
import {get} from 'svelte/store';
import {invoke} from '@tauri-apps/api/core';
import AboutModal from '$lib/components/AboutModal.svelte';
import {aboutVisible, showAbout} from '$lib/stores/AboutModalStore';
import {licenses} from '$lib/generated/licenses';

beforeEach(() => {
  aboutVisible.set(false);
  vi.mocked(invoke).mockReset();
  vi.mocked(invoke).mockResolvedValue(undefined);
});

describe('AboutModal', () => {
  it('stays hidden until asked for', () => {
    render(AboutModal);

    expect(screen.queryByText('Escapement Audio')).not.toBeInTheDocument();
  });

  it('shows the product, company, version and website', async () => {
    render(AboutModal);
    showAbout();

    expect(await screen.findByText('Escapement Audio')).toBeInTheDocument();
    expect(screen.getByText(__APP_VERSION__)).toBeInTheDocument();
    expect(screen.getByAltText('3mfv')).toBeInTheDocument();
    expect(screen.getByText(/© 2026 Escapement Audio/)).toBeInTheDocument();

    await fireEvent.click(screen.getByText('escapement-audio.co.uk'));
    expect(invoke).toHaveBeenCalledWith('open_website');
  });

  it('lists the open source licences and opens the full texts', async () => {
    render(AboutModal);
    showAbout();

    await fireEvent.click(
      await screen.findByText('Open source licence information')
    );

    for (const name of ['miniz', 'pugixml', 'nlohmann/json', 'three.js']) {
      expect(screen.getByText(name)).toBeInTheDocument();
    }
    expect(licenses.some((entry) => entry.category === 'Rust')).toBe(true);

    await fireEvent.click(screen.getByText('View all licence texts'));
    expect(invoke).toHaveBeenCalledWith('open_third_party_notices');
  });

  it('closes with the close button', async () => {
    render(AboutModal);
    showAbout();

    await fireEvent.click(await screen.findByText('✕'));

    expect(get(aboutVisible)).toBe(false);
  });
});
