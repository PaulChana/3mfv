import {writable} from 'svelte/store';
import {browser} from '$app/environment';
import {
  init,
  locale as i18nLocale,
  register,
  getLocaleFromNavigator,
} from 'svelte-i18n';

type LocaleJson = {
  meta?: {
    language?: string;
  };
  [key: string]: unknown;
};

type LocaleModule = {
  default: LocaleJson;
};

const modules = import.meta.glob('../locales/*.json') as Record<
  string,
  () => Promise<LocaleModule>
>;

const availableLanguages = Object.keys(modules).map((path) => {
  const filename = path.split('/').pop()!;
  const lang = filename.replace('.json', '');
  return lang;
});

for (const lang of availableLanguages) {
  register(lang, () => modules[`../locales/${lang}.json`]());
}

export const selectedLanguage = writable<string | null>(null);

export const languages = writable<{code: string; label: string}[]>([
  {code: 'auto', label: 'Autodetect'},
  ...availableLanguages.map((code) => ({code, label: code})),
]);

let initialLocale = getLocaleFromNavigator() ?? 'en';

if (browser) {
  const saved = localStorage.getItem('ui-language');

  if (saved === 'auto') {
    initialLocale = getLocaleFromNavigator() ?? 'en';
  } else if (saved) {
    initialLocale = saved;
  }
}

init({
  fallbackLocale: 'en',
  initialLocale,
  loadingDelay: 200,
  warnOnMissingMessages: true,
});

if (browser) {
  const saved = localStorage.getItem('ui-language') ?? 'auto';
  selectedLanguage.set(saved);
}

selectedLanguage.subscribe((lang) => {
  if (!browser) {
    return;
  }

  const effective = lang || 'auto';

  localStorage.setItem('ui-language', effective);

  if (effective === 'auto') {
    i18nLocale.set(getLocaleFromNavigator() ?? 'en');
  } else {
    i18nLocale.set(effective);
  }
});

export async function listLanguages() {
  const results: {code: string; label: string}[] = [
    {code: 'auto', label: 'Autodetect'},
  ];

  for (const path in modules) {
    const load = modules[path];
    const mod = await load();
    const data = mod.default;

    const code = path.split('/').pop()!.replace('.json', '');
    const label =
      data.meta?.language && typeof data.meta.language === 'string'
        ? data.meta.language
        : code;

    results.push({code, label});
  }

  return results;
}
