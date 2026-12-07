export type PaletteId = 'super-dark' | 'dark' | 'light' | 'super-light';

export interface Palette {
  id: PaletteId;
  type: 'light' | 'dark';
  background: string;
  panel: string;
  border: string;
  text: string;
  defaultAccent: string;
}

export interface AccentPreset {
  key: string;
  value: string;
}
