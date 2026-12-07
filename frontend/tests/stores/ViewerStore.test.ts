import {beforeEach, describe, expect, it, vi} from 'vitest';
import {get} from 'svelte/store';
import {invoke} from '@tauri-apps/api/core';
import {
  currentScene,
  loadError,
  loadStatus,
  requestView,
  selectPlate,
  selectedPlate,
  showFile,
  viewRequest,
} from '$lib/stores/ViewerStore';
import {packScene, summary} from '../helpers/scene';

const mockedInvoke = vi.mocked(invoke);

function respondWith(plates: number) {
  mockedInvoke.mockResolvedValueOnce(packScene(summary(plates), [], []));
}

beforeEach(async () => {
  mockedInvoke.mockReset();
  await showFile(null);
});

describe('showing a file', () => {
  it('loads the scene and starts on the first plate', async () => {
    selectedPlate.set('all');
    respondWith(2);

    await showFile({path: '/prints/a.3mf', modified: 1});

    expect(mockedInvoke).toHaveBeenCalledWith('load_model', {
      path: '/prints/a.3mf',
    });
    expect(get(loadStatus)).toBe('ready');
    expect(get(currentScene)?.summary.plates).toHaveLength(2);
    expect(get(selectedPlate)).toBe(1);
  });

  it('does not reload a file that has not changed', async () => {
    respondWith(1);
    await showFile({path: '/prints/a.3mf', modified: 1});

    await showFile({path: '/prints/a.3mf', modified: 1});

    expect(mockedInvoke).toHaveBeenCalledTimes(1);
  });

  it('reloads a changed file and keeps the chosen plate', async () => {
    respondWith(3);
    await showFile({path: '/prints/a.3mf', modified: 1});
    selectedPlate.set(3);
    respondWith(3);

    await showFile({path: '/prints/a.3mf', modified: 2});

    expect(mockedInvoke).toHaveBeenCalledTimes(2);
    expect(get(selectedPlate)).toBe(3);
  });

  it('reports a file that cannot be read', async () => {
    mockedInvoke.mockRejectedValueOnce('Could not open broken.3mf');

    await showFile({path: '/prints/broken.3mf', modified: 1});

    expect(get(loadStatus)).toBe('failed');
    expect(get(loadError)).toBe('Could not open broken.3mf');
    expect(get(currentScene)).toBeNull();
  });

  it('ignores a slow load once another file is chosen', async () => {
    let finishFirst: (value: ArrayBuffer) => void = () => {};
    mockedInvoke.mockReturnValueOnce(
      new Promise((resolve) => (finishFirst = resolve))
    );
    respondWith(1);

    const first = showFile({path: '/prints/slow.3mf', modified: 1});
    await showFile({path: '/prints/fast.3mf', modified: 1});
    finishFirst(packScene(summary(4), [], []));
    await first;

    expect(get(currentScene)?.path).toBe('/prints/fast.3mf');
  });
});

describe('camera requests', () => {
  it('counts each request so repeats are seen', () => {
    const before = get(viewRequest).serial;

    requestView('top');
    requestView('top');

    expect(get(viewRequest)).toEqual({direction: 'top', serial: before + 2});
  });

  it('frames a plate when it is chosen', () => {
    selectPlate(2);

    expect(get(selectedPlate)).toBe(2);
    expect(get(viewRequest).direction).toBe('iso');
  });
});
