import {describe, expect, it} from 'vitest';
import {decodeScene, triangleCount} from '$lib/services/SceneService';
import {packScene, summary} from '../helpers/scene';

describe('decodeScene', () => {
  it('reads the summary and the aligned buffers', () => {
    const buffer = packScene(
      summary(1),
      [1, 2, 3, 4, 5, 6, 7, 8, 9],
      [0, 1, 2]
    );

    const scene = decodeScene('/prints/a.3mf', buffer);

    expect(scene.path).toBe('/prints/a.3mf');
    expect(scene.summary.title).toBe('Holder');
    expect(Array.from(scene.positions)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(Array.from(scene.indices)).toEqual([0, 1, 2]);
    expect(triangleCount(scene)).toBe(1);
  });
});
