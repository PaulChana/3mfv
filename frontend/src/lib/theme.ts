import {LazyStore} from '@tauri-apps/plugin-store';
import {writable} from 'svelte/store';
import {
  clearResolvedColours,
  contrastingText,
  mix,
  normaliseHex,
  parseHex,
  readableOn,
  toHex,
} from './colour';
import type {Palette, PaletteId, AccentPreset} from './types/theme';

export const themeVersion = writable(0);
export const currentPalette = writable<PaletteId>('dark');
export const currentAccent = writable<string>('#94c7b6');

export const defaultPalette: PaletteId = 'dark';

export const palettes: Palette[] = [
  {
    id: 'super-dark',
    type: 'dark',
    background: '#0f1012',
    panel: '#191a1c',
    border: '#3a3d42',
    text: '#ede0ce',
    defaultAccent: '#92b55f',
  },
  {
    id: 'dark',
    type: 'dark',
    background: '#23201c',
    panel: '#312d27',
    border: '#5c5449',
    text: '#edebe6',
    defaultAccent: '#94c7b6',
  },
  {
    id: 'light',
    type: 'light',
    background: '#faf4ed',
    panel: '#e1dbd5',
    border: '#b8b3ae',
    text: '#575279',
    defaultAccent: '#d7827e',
  },
  {
    id: 'super-light',
    type: 'light',
    background: '#ffffff',
    panel: '#f2f2f2',
    border: '#bfbfbf',
    text: '#000000',
    defaultAccent: '#007acc',
  },
];

export const accentPresets: AccentPreset[] = [
  {key: 'Red', value: '#e5484d'},
  {key: 'Coral', value: '#f2695c'},
  {key: 'Clay', value: '#d7827e'},
  {key: 'Rust', value: '#cc6633'},
  {key: 'Orange', value: '#f2761a'},
  {key: 'Amber', value: '#e8a33d'},
  {key: 'Gold', value: '#d9a326'},
  {key: 'Sand', value: '#c2a878'},
  {key: 'Bronze', value: '#a9836b'},
  {key: 'Olive', value: '#9a9d4a'},
  {key: 'Moss', value: '#92b55f'},
  {key: 'Lime', value: '#a8cc47'},
  {key: 'Green', value: '#40b869'},
  {key: 'Sage', value: '#94c7b6'},
  {key: 'Mint', value: '#4dc9a0'},
  {key: 'Jade', value: '#0ca678'},
  {key: 'Teal', value: '#12a594'},
  {key: 'Cyan', value: '#0fb5c4'},
  {key: 'Sky', value: '#22a7e8'},
  {key: 'Azure', value: '#007acc'},
  {key: 'Blue', value: '#3b82f6'},
  {key: 'Steel', value: '#5f8fa8'},
  {key: 'Slate', value: '#7b8794'},
  {key: 'Indigo', value: '#5c7cfa'},
  {key: 'Violet', value: '#7c5cff'},
  {key: 'Lavender', value: '#a99ae0'},
  {key: 'Purple', value: '#9775fa'},
  {key: 'Plum', value: '#a05ea8'},
  {key: 'Magenta', value: '#cc5de8'},
  {key: 'Pink', value: '#f06595'},
  {key: 'Rose', value: '#e93d82'},
  {key: 'Crimson', value: '#d6336c'},
];

let storeFactory: () => LazyStore = () => {
  if (typeof window === 'undefined') {
    throw new Error('LazyStore used outside browser');
  }
  return new LazyStore('theme.json');
};

export function setThemeStoreFactory(factory: () => LazyStore) {
  storeFactory = factory;
}

export function getThemeStore(): LazyStore {
  return storeFactory();
}

export function getPalette(id: PaletteId): Palette {
  return palettes.find((p) => p.id === id) ?? palettes[1];
}

export function isPaletteId(value: unknown): value is PaletteId {
  return palettes.some((p) => p.id === value);
}

export function migrateThemeName(name: string | null | undefined): PaletteId {
  return isPaletteId(name) ? name : defaultPalette;
}

export function applyTheme(paletteId: PaletteId, accent: string): void {
  const palette = getPalette(paletteId);
  const root = document.documentElement;
  clearResolvedColours();
  const background = parseHex(palette.background);
  const accentHex = normaliseHex(accent) ?? palette.defaultAccent;
  const accentRgb = parseHex(accentHex);

  root.style.setProperty('--background', palette.background);
  root.style.setProperty('--panel-background', palette.panel);
  root.style.setProperty('--border', palette.border);
  root.style.setProperty('--text', palette.text);
  root.style.setProperty('--accent', accentHex);

  if (background && accentRgb) {
    root.style.setProperty(
      '--accent-contrast',
      toHex(contrastingText(accentRgb))
    );
    root.style.setProperty(
      '--accent-readable',
      toHex(readableOn(accentRgb, background, 4.5))
    );
    root.style.setProperty(
      '--accent-quiet',
      toHex(mix(accentRgb, background, palette.type === 'dark' ? 0.72 : 0.82))
    );
  }

  root.dataset.themeType = palette.type;
  root.dataset.palette = palette.id;

  currentPalette.set(palette.id);
  currentAccent.set(accentHex);
  themeVersion.update((n) => n + 1);
}

export async function reloadStoredTheme(): Promise<void> {
  const themeStore = getThemeStore();
  let paletteId = defaultPalette;
  let accent: string | null = null;
  try {
    paletteId = migrateThemeName(await themeStore.get<string>('palette'));
    accent = (await themeStore.get<string>('accent')) ?? null;
  } catch {
    paletteId = defaultPalette;
  }
  applyTheme(paletteId, accent ?? getPalette(paletteId).defaultAccent);
}

export async function changePalette(id: PaletteId): Promise<void> {
  const themeStore = getThemeStore();
  const storedAccent = await themeStore.get<string>('accent');
  applyTheme(id, storedAccent ?? getPalette(id).defaultAccent);
  await themeStore.set('palette', id);
  await themeStore.save();
}

export async function changeAccent(accent: string): Promise<void> {
  const hex = normaliseHex(accent);
  if (!hex) return;
  const themeStore = getThemeStore();
  const paletteId = migrateThemeName(await themeStore.get<string>('palette'));
  applyTheme(paletteId, hex);
  await themeStore.set('accent', hex);
  await themeStore.save();
}
