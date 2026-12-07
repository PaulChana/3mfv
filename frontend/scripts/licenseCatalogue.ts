export interface LicenceEntry {
  name: string;
  version: string;
  url: string;
  license: string;
  category: 'C++' | 'Models' | 'Rust' | 'Frontend';
  platform?: 'macos' | 'windows';
}

export interface CppEntry {
  name?: string;
  license?: string;
  url?: string;
  tooling?: string;
  proprietary?: string;
  licenceFiles?: string[];
  licenceFromHeader?: string;
}

export const cppCatalogue: Record<string, CppEntry> = {
  Catch2: {tooling: 'Unit test framework'},
  fast_float: {
    name: 'fast_float',
    license: 'Apache-2.0 OR BSL-1.0 OR MIT',
    url: 'https://github.com/fastfloat/fast_float',
  },
  json: {
    name: 'nlohmann/json',
    license: 'MIT',
    url: 'https://github.com/nlohmann/json',
    licenceFiles: ['LICENSE.MIT'],
  },
  miniz: {
    name: 'miniz',
    license: 'MIT',
    url: 'https://github.com/richgel999/miniz',
  },
  pugixml: {
    name: 'pugixml',
    license: 'MIT',
    url: 'https://github.com/zeux/pugixml',
  },
};

export const frontendLicenceOverrides: Record<string, string> = {};

export const frontendLicenceTextFromCrate: Record<string, string> = {};

export interface PerFileLicence {
  license: string;
  marker: RegExp;
}

export const rustCratesWithPerFileLicences: Record<string, PerFileLicence> = {};

export interface ModelEntry extends LicenceEntry {
  attribution: string;
  licenceText?: string;
}

export const modelCatalogue: ModelEntry[] = [];

export const shippingDevDependencies: string[] = [
  '@sveltejs/kit',
  '@tauri-apps/api',
  '@tauri-apps/plugin-dialog',
  '@tauri-apps/plugin-store',
  '@tauri-apps/plugin-window-state',
  'lucide-svelte',
  'svelte',
  'svelte-i18n',
  'three',
  'vite',
];

export const frontendDisplayNames: Record<string, string> = {
  '@sveltejs/kit': 'SvelteKit',
  '@tauri-apps/api': 'Tauri API',
  'svelte': 'Svelte',
  'three': 'three.js',
  'vite': 'Vite',
};
