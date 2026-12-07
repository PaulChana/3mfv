import {get, writable} from 'svelte/store';
import type {
  LoadedScene,
  PlateSelection,
  ViewDirection,
} from '$lib/types/scene';
import {loadScene} from '$lib/services/SceneService';

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'failed';

export const currentScene = writable<LoadedScene | null>(null);
export const loadStatus = writable<LoadStatus>('idle');
export const loadError = writable<string | null>(null);
export const selectedPlate = writable<PlateSelection>(1);
export const showBed = writable(true);
export const viewRequest = writable<{
  direction: ViewDirection;
  serial: number;
}>({direction: 'iso', serial: 0});

let loadGeneration = 0;
let loadedKey: string | null = null;

export interface FileVersion {
  path: string;
  modified: number;
}

export function defaultPlate(scene: LoadedScene): PlateSelection {
  return scene.summary.plates[0]?.number ?? 'all';
}

function hasPlate(scene: LoadedScene, plate: PlateSelection): boolean {
  return (
    plate === 'all' || scene.summary.plates.some((p) => p.number === plate)
  );
}

export async function showFile(file: FileVersion | null): Promise<void> {
  const key = file ? `${file.path}\u0000${file.modified}` : null;
  if (key !== null && key === loadedKey) return;
  const generation = ++loadGeneration;
  loadedKey = key;
  if (file === null) {
    currentScene.set(null);
    loadStatus.set('idle');
    loadError.set(null);
    return;
  }
  const path = file.path;
  const reloading = get(currentScene)?.path === path;
  loadStatus.set('loading');
  loadError.set(null);
  try {
    const scene = await loadScene(path);
    if (generation !== loadGeneration) return;
    if (!reloading || !hasPlate(scene, get(selectedPlate))) {
      selectedPlate.set(defaultPlate(scene));
    }
    currentScene.set(scene);
    loadStatus.set('ready');
  } catch (error) {
    if (generation !== loadGeneration) return;
    loadedKey = null;
    currentScene.set(null);
    loadError.set(String(error));
    loadStatus.set('failed');
  }
}

export function requestView(direction: ViewDirection): void {
  viewRequest.update(({serial}) => ({direction, serial: serial + 1}));
}

export function selectPlate(plate: PlateSelection): void {
  selectedPlate.set(plate);
  requestView('iso');
}
