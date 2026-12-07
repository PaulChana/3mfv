import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {render, screen, waitFor} from '@testing-library/svelte';
import {invoke} from '@tauri-apps/api/core';
import Thumbnail from '$lib/components/Thumbnail.svelte';
import {forgetThumbnails} from '$lib/services/ThumbnailService';

const mockedInvoke = vi.mocked(invoke);
const originalObserver = globalThis.IntersectionObserver;

beforeEach(() => {
  forgetThumbnails();
  mockedInvoke.mockReset();
  URL.createObjectURL = vi.fn(() => 'blob:plate');
  URL.revokeObjectURL = vi.fn();
  globalThis.IntersectionObserver = class {
    constructor(private callback: IntersectionObserverCallback) {}
    observe() {
      this.callback(
        [{isIntersecting: true} as IntersectionObserverEntry],
        this as unknown as IntersectionObserver
      );
    }
    disconnect() {}
    unobserve() {}
    takeRecords() {
      return [];
    }
  } as unknown as typeof IntersectionObserver;
});

afterEach(() => {
  globalThis.IntersectionObserver = originalObserver;
});

describe('Thumbnail', () => {
  it('shows the picture once it is in view', async () => {
    mockedInvoke.mockResolvedValue(new ArrayBuffer(4));

    render(Thumbnail, {props: {path: '/prints/a.3mf', modified: 1, plate: 2}});

    await waitFor(() =>
      expect(screen.getByRole('presentation')).toHaveAttribute(
        'src',
        'blob:plate'
      )
    );
    expect(mockedInvoke).toHaveBeenCalledWith('get_thumbnail', {
      path: '/prints/a.3mf',
      plate: 2,
      modified: 1,
    });
  });

  it('keeps the placeholder when there is no picture', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    mockedInvoke.mockRejectedValue('no thumbnail');

    render(Thumbnail, {props: {path: '/prints/b.3mf', modified: 1}});

    await waitFor(() => expect(mockedInvoke).toHaveBeenCalled());
    expect(screen.queryByRole('presentation')).not.toBeInTheDocument();
  });
});
