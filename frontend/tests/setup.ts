import '@testing-library/jest-dom/vitest';
import {vi} from 'vitest';

process.env.DEBUG_PRINT_LIMIT = '0';

const localStorageStore: Record<string, string> = {};
const localStorageMock: Storage = {
  getItem: (key: string) => localStorageStore[key] ?? null,
  setItem: (key: string, value: string) => {
    localStorageStore[key] = value;
  },
  removeItem: (key: string) => {
    delete localStorageStore[key];
  },
  clear: () => {
    for (const key of Object.keys(localStorageStore)) {
      delete localStorageStore[key];
    }
  },
  get length() {
    return Object.keys(localStorageStore).length;
  },
  key: (index: number) => Object.keys(localStorageStore)[index] ?? null,
};
Object.defineProperty(globalThis, 'localStorage', {
  value: localStorageMock,
  writable: true,
  configurable: true,
});

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as any;
}

if (typeof globalThis.IntersectionObserver === 'undefined') {
  globalThis.IntersectionObserver = class IntersectionObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as any;
}

if (!HTMLElement.prototype.animate) {
  HTMLElement.prototype.animate = vi.fn(() => {
    const animation = {
      onfinish: null as (() => void) | null,
      finished: Promise.resolve(),
      cancel: vi.fn(),
      finish: vi.fn(),
    };
    setTimeout(() => animation.onfinish?.(), 0);
    return animation;
  }) as any;
}

HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as any;

const stderrWrite = process.stderr.write.bind(process.stderr);
process.stderr.write = ((chunk: any, ...args: any[]) => {
  if (String(chunk).includes('Could not parse CSS stylesheet')) {
    return true;
  }
  return stderrWrite(chunk, ...args);
}) as typeof process.stderr.write;

vi.mock('svelte-i18n', () => {
  const translateFn = (
    key: string,
    options?: {values?: Record<string, string | number>}
  ) =>
    key.replace(/\{(\w+)\}/g, (whole, name) =>
      options?.values && name in options.values
        ? String(options.values[name])
        : whole
    );
  const tStore = {
    subscribe: (cb: (value: any) => void) => {
      cb(translateFn);
      return () => {};
    },
  };
  return {
    init: vi.fn(),
    locale: {
      set: vi.fn(),
      subscribe: (cb: (value: string) => void) => {
        cb('en');
        return () => {};
      },
    },
    register: vi.fn(),
    getLocaleFromNavigator: vi.fn(() => 'en'),
    t: tStore,
    _: tStore,
    isLoading: {
      subscribe: (cb: (value: boolean) => void) => {
        cb(false);
        return () => {};
      },
    },
  };
});

vi.mock('$app/environment', () => ({
  browser: false,
  building: false,
  dev: true,
  version: 'test',
}));

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(),
}));

vi.mock('@tauri-apps/api/path', () => ({
  resolveResource: vi.fn().mockResolvedValue('/mock/icons/drag.png'),
}));

vi.mock('@tauri-apps/api/event', () => ({
  emit: vi.fn(),
  listen: vi.fn(() => Promise.resolve(() => {})),
  once: vi.fn(() => Promise.resolve(() => {})),
}));

vi.mock('@tauri-apps/plugin-store', () => {
  const files = new Map<string, Map<string, unknown>>();
  class LazyStore {
    private values: Map<string, unknown>;
    constructor(path: string) {
      if (!files.has(path)) files.set(path, new Map());
      this.values = files.get(path)!;
    }
    async get<T>(key: string): Promise<T | undefined> {
      return this.values.get(key) as T | undefined;
    }
    async set(key: string, value: unknown): Promise<void> {
      this.values.set(key, value);
    }
    async save(): Promise<void> {}
  }
  return {LazyStore};
});

vi.mock('@tauri-apps/plugin-dialog', () => ({
  open: vi.fn(),
  save: vi.fn(),
}));

vi.mock('@tauri-apps/api/window', () => ({
  getCurrentWindow: () => ({
    show: vi.fn(),
    isFocused: vi.fn(() => Promise.resolve(true)),
    onFocusChanged: vi.fn(() => Promise.resolve(() => {})),
  }),
}));

vi.mock('@tauri-apps/api/webview', () => ({
  getCurrentWebview: () => ({
    onDragDropEvent: vi.fn(() => Promise.resolve(() => {})),
  }),
}));
