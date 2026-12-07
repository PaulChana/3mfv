import {resolveColour} from '$lib/colour';
import {cssColourToHex} from './cssColour';
import type {ViewerColours} from './SceneView';

export function viewerColours(): ViewerColours {
  const resolve = (variable: string, fallback: string) =>
    cssColourToHex(resolveColour(`var(${variable})`), fallback);
  return {
    background: resolve('--background', '#23201c'),
    bed: resolve('--surface-raised-2', '#34302a'),
    grid: resolve('--surface-line', '#4a453d'),
    gridMajor: resolve('--surface-graticule', '#6b645a'),
    outline: resolve('--border-strong', '#8a8378'),
  };
}
