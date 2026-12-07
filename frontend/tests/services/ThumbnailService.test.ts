import {beforeEach, describe, expect, it, vi} from 'vitest';
import {invoke} from '@tauri-apps/api/core';
import {forgetThumbnails, thumbnailUrl} from '$lib/services/ThumbnailService';

const mockedInvoke = vi.mocked(invoke);

beforeEach(() => {
  forgetThumbnails();
  mockedInvoke.mockReset();
  URL.createObjectURL = vi.fn(() => 'blob:thumbnail');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('thumbnailUrl', () => {
  it('asks the backend once for each file version and plate', async () => {
    mockedInvoke.mockResolvedValue(new ArrayBuffer(4));

    const first = await thumbnailUrl('/prints/a.3mf', 5);
    const again = await thumbnailUrl('/prints/a.3mf', 5);
    await thumbnailUrl('/prints/a.3mf', 6);
    await thumbnailUrl('/prints/a.3mf', 6, 2);

    expect(first).toBe('blob:thumbnail');
    expect(again).toBe('blob:thumbnail');
    expect(mockedInvoke).toHaveBeenCalledTimes(3);
    expect(mockedInvoke).toHaveBeenCalledWith('get_thumbnail', {
      path: '/prints/a.3mf',
      plate: 2,
      modified: 6,
    });
  });

  it('gives no picture when the backend cannot make one', async () => {
    mockedInvoke.mockRejectedValue('Could not open');

    expect(await thumbnailUrl('/prints/broken.3mf', 1)).toBeNull();
  });
});
