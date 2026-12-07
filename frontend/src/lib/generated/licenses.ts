export interface RequiredNotice {
  id: string;
  title: string;
  summary: string;
  text?: string;
}

export const requiredNotices: RequiredNotice[] = [
  {
    "id": "mpl",
    "title": "Mozilla Public License components",
    "summary": "The Rust crates listed under the Mozilla Public License 2.0 are used unmodified. Their source code is available from the repository linked next to each one in the complete list of licence texts."
  }
];

export interface LicenseEntry {
  name: string;
  version: string;
  url: string;
  license: string;
  category: 'C++' | 'Models' | 'Rust' | 'Frontend';
  platform?: 'macos' | 'windows';
}

export const licenses: LicenseEntry[] = [
  {
    name: 'fast_float',
    version: '8.0.2',
    url: 'https://github.com/fastfloat/fast_float',
    license: 'Apache-2.0 OR BSL-1.0 OR MIT',
    category: 'C++',
  },
  {
    name: 'miniz',
    version: '3.0.2',
    url: 'https://github.com/richgel999/miniz',
    license: 'MIT',
    category: 'C++',
  },
  {
    name: 'nlohmann/json',
    version: '3.11.3',
    url: 'https://github.com/nlohmann/json',
    license: 'MIT',
    category: 'C++',
  },
  {
    name: 'pugixml',
    version: '1.14',
    url: 'https://github.com/zeux/pugixml',
    license: 'MIT',
    category: 'C++',
  },
  {
    name: 'log',
    version: '0.4.28',
    url: 'https://github.com/rust-lang/log',
    license: 'MIT/Apache-2.0',
    category: 'Rust',
  },
  {
    name: 'notify-debouncer-mini',
    version: '0.7.0',
    url: 'https://github.com/notify-rs/notify.git',
    license: 'MIT/Apache-2.0',
    category: 'Rust',
  },
  {
    name: 'serde',
    version: '1.0.228',
    url: 'https://github.com/serde-rs/serde',
    license: 'MIT/Apache-2.0',
    category: 'Rust',
  },
  {
    name: 'serde_json',
    version: '1.0.145',
    url: 'https://github.com/serde-rs/json',
    license: 'MIT/Apache-2.0',
    category: 'Rust',
  },
  {
    name: 'tauri',
    version: '2.10.3',
    url: 'https://github.com/tauri-apps/tauri',
    license: 'Apache-2.0/MIT',
    category: 'Rust',
  },
  {
    name: 'tauri-plugin-dialog',
    version: '2.4.2',
    url: 'https://github.com/tauri-apps/plugins-workspace',
    license: 'Apache-2.0/MIT',
    category: 'Rust',
  },
  {
    name: 'tauri-plugin-store',
    version: '2.4.1',
    url: 'https://github.com/tauri-apps/plugins-workspace',
    license: 'Apache-2.0/MIT',
    category: 'Rust',
  },
  {
    name: 'tauri-plugin-window-state',
    version: '2.4.1',
    url: 'https://github.com/tauri-apps/plugins-workspace',
    license: 'Apache-2.0/MIT',
    category: 'Rust',
  },
  {
    name: 'tokio',
    version: '1.48.0',
    url: 'https://github.com/tokio-rs/tokio',
    license: 'MIT',
    category: 'Rust',
  },
  {
    name: 'trash',
    version: '5.4.0',
    url: 'https://github.com/ArturKovacs/trash',
    license: 'MIT',
    category: 'Rust',
  },
  {
    name: '@tauri-apps/plugin-dialog',
    version: '2.4.2',
    url: 'https://github.com/tauri-apps/plugins-workspace',
    license: 'MIT OR Apache-2.0',
    category: 'Frontend',
  },
  {
    name: '@tauri-apps/plugin-store',
    version: '2.4.1',
    url: 'https://github.com/tauri-apps/plugins-workspace',
    license: 'MIT OR Apache-2.0',
    category: 'Frontend',
  },
  {
    name: '@tauri-apps/plugin-window-state',
    version: '2.4.1',
    url: 'https://github.com/tauri-apps/plugins-workspace',
    license: 'MIT OR Apache-2.0',
    category: 'Frontend',
  },
  {
    name: 'lucide-svelte',
    version: '0.555.0',
    url: 'https://github.com/lucide-icons/lucide',
    license: 'ISC',
    category: 'Frontend',
  },
  {
    name: 'Svelte',
    version: '5.43.6',
    url: 'https://github.com/sveltejs/svelte',
    license: 'MIT',
    category: 'Frontend',
  },
  {
    name: 'svelte-i18n',
    version: '4.0.1',
    url: 'https://github.com/kaisermann/svelte-i18n',
    license: 'MIT',
    category: 'Frontend',
  },
  {
    name: 'SvelteKit',
    version: '2.49.1',
    url: 'https://github.com/sveltejs/kit',
    license: 'MIT',
    category: 'Frontend',
  },
  {
    name: 'Tauri API',
    version: '2.10.1',
    url: 'https://github.com/tauri-apps/tauri',
    license: 'Apache-2.0 OR MIT',
    category: 'Frontend',
  },
  {
    name: 'three.js',
    version: '0.181.2',
    url: 'https://github.com/mrdoob/three.js',
    license: 'MIT',
    category: 'Frontend',
  },
  {
    name: 'Vite',
    version: '7.2.2',
    url: 'https://github.com/vitejs/vite',
    license: 'MIT',
    category: 'Frontend',
  },
];
