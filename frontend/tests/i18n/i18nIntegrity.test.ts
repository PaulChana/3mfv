import {describe, it, expect} from 'vitest';
import {readdirSync} from 'fs';
import {resolve} from 'path';

const localesDir = resolve(__dirname, '../../src/lib/locales');
const localeFiles = readdirSync(localesDir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => f.replace('.json', ''));

function collectKeys(obj: any, prefix = ''): string[] {
  return Object.keys(obj).flatMap((key) => {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (typeof obj[key] === 'object' && obj[key] !== null) {
      return collectKeys(obj[key], fullKey);
    }
    return fullKey;
  });
}

describe('i18n integrity', async () => {
  const en = await import(`$lib/locales/en.json`);
  const enKeys = collectKeys(en);

  const nonEnLocales = localeFiles.filter((l) => l !== 'en');

  it('should have at least 8 non-English locales', () => {
    expect(nonEnLocales.length).toBeGreaterThanOrEqual(8);
  });

  nonEnLocales.forEach((lang) => {
    it(`locale "${lang}" has matching keys`, async () => {
      const locale = await import(`$lib/locales/${lang}.json`);
      const localeKeys = collectKeys(locale);
      const missing = enKeys.filter((k) => !localeKeys.includes(k));
      const extra = localeKeys.filter((k) => !enKeys.includes(k));

      expect(missing, `Missing keys in ${lang}`).toEqual([]);
      expect(extra, `Extra keys in ${lang}`).toEqual([]);
    });
  });
});
