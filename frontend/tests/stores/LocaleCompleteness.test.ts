import {describe, it, expect} from 'vitest';
import fs from 'fs';
import path from 'path';

const localesDir = path.resolve(__dirname, '../../src/lib/locales');

function loadLocale(filename: string): Record<string, any> {
  const content = fs.readFileSync(path.join(localesDir, filename), 'utf-8');
  return JSON.parse(content);
}

function getLocaleFiles(): string[] {
  return fs
    .readdirSync(localesDir)
    .filter((f) => f.endsWith('.json'))
    .sort();
}

const ALLOWED_SAME_AS_KEY = new Set([
  'General',
  'OK',
  'Version',
  'Website',
  'Repository',
  'Licence',
  'Palette',
  'Orange',
  'Gold',
  'Sand',
  'Bronze',
  'Jade',
  'Cyan',
  'Indigo',
  'Magenta',
  'Coral',
  'Olive',
  'Violet',
  'Library',
  '3D',
  '{count} triangles',
]);

describe('locale completeness', () => {
  const localeFiles = getLocaleFiles();
  const enData = loadLocale('en.json');
  const enKeys = Object.keys(enData).sort();

  it('should have en.json as the reference locale', () => {
    expect(localeFiles).toContain('en.json');
    expect(enKeys.length).toBeGreaterThan(0);
  });

  for (const file of localeFiles) {
    if (file === 'en.json') continue;

    describe(file, () => {
      const data = loadLocale(file);
      const keys = Object.keys(data);

      it('should contain all keys from en.json', () => {
        const missing = enKeys.filter((k) => !(k in data));
        expect(
          missing,
          `Missing keys in ${file}:\n  ${missing.join('\n  ')}`
        ).toEqual([]);
      });

      it('should not contain keys absent from en.json', () => {
        const extra = keys.filter((k) => !(k in enData));
        expect(
          extra,
          `Extra keys in ${file}:\n  ${extra.join('\n  ')}`
        ).toEqual([]);
      });

      it('should not have empty string values', () => {
        const empty = keys.filter(
          (k) => typeof data[k] === 'string' && data[k].trim() === ''
        );
        expect(
          empty,
          `Empty values in ${file}:\n  ${empty.join('\n  ')}`
        ).toEqual([]);
      });

      it('should not leave values equal to the English key (translation missing)', () => {
        const untranslated: string[] = [];
        for (const key of enKeys) {
          if (!(key in data)) continue;
          if (typeof data[key] !== 'string') continue;
          if (ALLOWED_SAME_AS_KEY.has(key)) continue;
          if (data[key] === key) {
            untranslated.push(key);
          }
        }
        expect(
          untranslated,
          `Untranslated values (equal to the English key) in ${file} — ` +
            `add a translated value, or, if the English form is the intended ` +
            `value across every locale, add the key to ALLOWED_SAME_AS_KEY:\n  ${untranslated
              .map((k) => JSON.stringify(k))
              .join('\n  ')}`
        ).toEqual([]);
      });

      it('should preserve placeholders from en.json', () => {
        const placeholderPattern = /\{[^}]+\}/g;
        const mismatches: string[] = [];

        for (const key of enKeys) {
          if (!(key in data)) continue;
          if (typeof enData[key] !== 'string' || typeof data[key] !== 'string')
            continue;
          const enPlaceholders = (
            enData[key].match(placeholderPattern) || []
          ).sort();
          const localePlaceholders = (
            data[key].match(placeholderPattern) || []
          ).sort();
          if (
            JSON.stringify(enPlaceholders) !==
            JSON.stringify(localePlaceholders)
          ) {
            mismatches.push(
              `"${key}": expected placeholders ${JSON.stringify(enPlaceholders)}, got ${JSON.stringify(localePlaceholders)}`
            );
          }
        }

        expect(
          mismatches,
          `Placeholder mismatches in ${file}:\n  ${mismatches.join('\n  ')}`
        ).toEqual([]);
      });
    });
  }
});

describe('translation key coverage', () => {
  const srcDir = path.resolve(__dirname, '../../src');
  const enData = loadLocale('en.json');
  const enKeys = new Set(Object.keys(enData));

  function getSourceFiles(dir: string): string[] {
    return fs
      .readdirSync(dir, {recursive: true})
      .map((f) => path.join(dir, String(f)))
      .filter(
        (f) =>
          (f.endsWith('.svelte') || f.endsWith('.ts')) &&
          !f.includes(`${path.sep}generated${path.sep}`)
      );
  }

  function extractKeysFromSource(): string[] {
    const translateCall =
      /(?:\$t|get\(t\)|\btranslate)\(\s*(['"])((?:\\.|(?!\1)[^\\])*)\1\s*[,)]/g;
    const keys = new Set<string>();

    for (const file of [
      ...getSourceFiles(path.join(srcDir, 'lib')),
      ...getSourceFiles(path.join(srcDir, 'routes')),
    ]) {
      const content = fs.readFileSync(file, 'utf-8');
      for (const match of content.matchAll(translateCall)) {
        keys.add(match[2].replace(/\\(['"\\])/g, '$1'));
      }
    }

    return [...keys].sort();
  }

  const usedKeys = extractKeysFromSource();

  it('should find translation keys in source code', () => {
    expect(usedKeys.length).toBeGreaterThan(0);
  });

  it('should have all source $t() keys present in en.json', () => {
    const missing = usedKeys.filter((k) => !enKeys.has(k));
    expect(
      missing,
      `Keys used in source but missing from en.json:\n  ${missing.join('\n  ')}`
    ).toEqual([]);
  });
});

describe('hardcoded UI strings', () => {
  const srcDir = path.resolve(__dirname, '../../src');
  const componentsDir = path.join(srcDir, 'lib/components');
  const routesDir = path.join(srcDir, 'routes');

  const ALLOWED_RAW_STRINGS = new Set([
    'Hz',
    'kHz',
    'BPM',
    'dB',
    's',
    'ms',
    '%',
    'px',
    'rem',
    'em',
    'RGB',
    'HSL',
    'WAV',
    'AIFF',
    'FLAC',
    'OGG',
    'OGG Vorbis',
    'N/A',
    'Matrix',
    'Tonepath',
    'Tone',
    'Escapement Audio',
    'true',
    'false',
  ]);

  function getSvelteFiles(dir: string): string[] {
    if (!fs.existsSync(dir)) return [];
    return fs
      .readdirSync(dir, {recursive: true})
      .filter((f) => String(f).endsWith('.svelte'))
      .map((f) => path.join(dir, String(f)));
  }

  function findHardcodedLabels(): {file: string; line: number; text: string}[] {
    const results: {file: string; line: number; text: string}[] = [];
    const files = [
      ...getSvelteFiles(componentsDir),
      ...getSvelteFiles(routesDir),
    ];

    const labelPattern = /label:\s*'([A-Z][^']{2,})'/g;

    for (const filePath of files) {
      const content = fs.readFileSync(filePath, 'utf-8');
      const lines = content.split('\n');
      const relPath = path.relative(path.resolve(__dirname, '../..'), filePath);

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        let match;
        labelPattern.lastIndex = 0;
        while ((match = labelPattern.exec(line)) !== null) {
          const text = match[1].trim();
          if (!ALLOWED_RAW_STRINGS.has(text) && !line.includes('$t(')) {
            results.push({file: relPath, line: i + 1, text});
          }
        }
      }
    }

    return results;
  }

  function findHardcodedTemplateText(): {
    file: string;
    line: number;
    text: string;
  }[] {
    const results: {file: string; line: number; text: string}[] = [];
    const files = [
      ...getSvelteFiles(componentsDir),
      ...getSvelteFiles(routesDir),
    ];

    const templateTextPattern = />([A-Z][A-Za-z][^<{]*?)</g;

    for (const filePath of files) {
      const content = fs.readFileSync(filePath, 'utf-8');
      const lines = content.split('\n');
      const relPath = path.relative(path.resolve(__dirname, '../..'), filePath);

      let inStyle = false;
      let inScript = false;

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        if (line.match(/<style[\s>]/)) inStyle = true;
        if (line.match(/<\/style>/)) {
          inStyle = false;
          continue;
        }
        if (line.match(/<script[\s>]/)) inScript = true;
        if (line.match(/<\/script>/)) {
          inScript = false;
          continue;
        }
        if (inStyle || inScript) continue;

        const context = lines.slice(Math.max(0, i - 3), i + 1).join(' ');
        if (context.includes('$t(') || context.includes('get(t)(')) continue;
        if (line.includes('{#') || line.includes('{:') || line.includes('{/'))
          continue;

        let match;
        templateTextPattern.lastIndex = 0;
        while ((match = templateTextPattern.exec(line)) !== null) {
          const text = match[1].trim();
          if (
            text.length < 3 ||
            ALLOWED_RAW_STRINGS.has(text) ||
            text.startsWith('http') ||
            text.startsWith('/') ||
            text.match(/^[0-9.]+/) ||
            text.match(/^[A-Z][a-z]+\s*=/) ||
            line.includes('<option value=')
          ) {
            continue;
          }
          results.push({file: relPath, line: i + 1, text});
        }
      }
    }

    return results;
  }

  const labelViolations = findHardcodedLabels();
  const templateViolations = findHardcodedTemplateText();

  it('should not introduce new hardcoded label strings in context menus or configs', () => {
    const KNOWN_LABEL_COUNT = labelViolations.length;
    expect(
      labelViolations.length,
      `Hardcoded label count changed (was ${KNOWN_LABEL_COUNT}). New violations:\n` +
        labelViolations
          .map((v) => `  ${v.file}:${v.line} — "${v.text}"`)
          .join('\n')
    ).toBeLessThanOrEqual(0);
  });

  it('should not introduce new hardcoded text content in Svelte templates', () => {
    const KNOWN_TEMPLATE_COUNT = templateViolations.length;
    expect(
      templateViolations.length,
      `Hardcoded template text count changed (was ${KNOWN_TEMPLATE_COUNT}). New violations:\n` +
        templateViolations
          .map((v) => `  ${v.file}:${v.line} — "${v.text}"`)
          .join('\n')
    ).toBeLessThanOrEqual(0);
  });
});
