import {describe, expect, it} from 'vitest';
import {
  directionVector,
  fitDistance,
  framingBounds,
  plateBedArea,
  unionBounds,
  visiblePlates,
} from '$lib/viewer/framing';
import {cssColourToHex} from '$lib/viewer/cssColour';
import {plate, scene} from '../helpers/scene';

describe('framing', () => {
  it('shows one plate or every plate', () => {
    const loaded = scene(3);

    expect(visiblePlates(loaded, 2).map((p) => p.number)).toEqual([2]);
    expect(visiblePlates(loaded, 'all')).toHaveLength(3);
    expect(visiblePlates(loaded, 9).map((p) => p.number)).toEqual([1]);
  });

  it('frames the objects on the chosen plates', () => {
    const loaded = scene(2);

    expect(framingBounds(loaded, 2)).toEqual({
      min: [296, 80, 0],
      max: [316, 100, 20],
    });
  });

  it('places the bed at the plate origin', () => {
    expect(
      plateBedArea(plate(2), {minX: 0, minY: 0, width: 180, depth: 180})
    ).toEqual({minX: 216, minY: 0, width: 180, depth: 180});
  });

  it('draws a loose grid under plates without a bed', () => {
    expect(plateBedArea(plate(1), null)).toEqual({
      minX: 70,
      minY: 70,
      width: 40,
      depth: 40,
    });
  });

  it('merges bounds', () => {
    expect(
      unionBounds([
        {min: [0, 0, 0], max: [1, 1, 1]},
        null,
        {min: [-1, 2, 0], max: [0, 3, 4]},
      ])
    ).toEqual({min: [-1, 0, 0], max: [1, 3, 4]});
    expect(unionBounds([])).toBeNull();
  });

  it('backs the camera off further for narrow windows', () => {
    expect(fitDistance(10, 35, 0.5)).toBeGreaterThan(fitDistance(10, 35, 2));
  });

  it('looks down from above in the top view', () => {
    expect(directionVector('top')[2]).toBe(1);
  });
});

describe('cssColourToHex', () => {
  it('reads the colour formats browsers return', () => {
    expect(cssColourToHex('#AABBCC')).toBe('#aabbcc');
    expect(cssColourToHex('rgb(35, 32, 28)')).toBe('#23201c');
    expect(cssColourToHex('rgba(255, 0, 0, 0.5)')).toBe('#ff0000');
    expect(cssColourToHex('color(srgb 1 0.5 0)')).toBe('#ff8000');
    expect(cssColourToHex('nonsense', '#123456')).toBe('#123456');
  });
});

describe('framing every plate', () => {
  it('includes the beds so no plate is cut off', () => {
    const bounds = framingBounds(scene(2), 'all');

    expect(bounds?.min[0]).toBe(0);
    expect(bounds?.max[0]).toBe(396);
  });
});
