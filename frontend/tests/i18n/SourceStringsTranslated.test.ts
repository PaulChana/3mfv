import {describe, expect, it} from 'vitest';
import fs from 'fs';
import path from 'path';

const srcDir = path.resolve(__dirname, '../../src');
const en = JSON.parse(
  fs.readFileSync(path.join(srcDir, 'lib/locales/en.json'), 'utf-8')
) as Record<string, unknown>;

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) return sourceFiles(full);
    return full.endsWith('.svelte') || full.endsWith('.ts') ? [full] : [];
  });
}

const TRANSLATE_CALL =
  /(?:\$t|translate|get\(t\))\(\s*(['"])((?:\\.|(?!\1).)*?)\1/gs;
const CONFIRM_MODAL = /<ConfirmModal(.*?)\/>/gs;
const CONFIRM_TEXT =
  /\n\s*(?:title|message|confirmLabel|cancelLabel)=\{?(['"])((?:(?!\1).)*?)\1/g;

function usedStrings(): Map<string, string> {
  const used = new Map<string, string>();
  for (const file of sourceFiles(srcDir)) {
    const content = fs.readFileSync(file, 'utf-8');
    const relative = path.relative(srcDir, file);
    for (const match of content.matchAll(TRANSLATE_CALL)) {
      used.set(match[2].replace(/\\'/g, "'"), relative);
    }
    for (const modal of content.matchAll(CONFIRM_MODAL)) {
      for (const match of `\n${modal[1]}`.matchAll(CONFIRM_TEXT)) {
        used.set(match[2], relative);
      }
    }
  }
  return used;
}

describe('source strings', () => {
  it('finds the strings the interface translates', () => {
    expect(usedStrings().size).toBeGreaterThan(10);
  });

  it('has every translated string in en.json', () => {
    const missing = [...usedStrings()]
      .filter(([key]) => !(key in en))
      .map(([key, file]) => `${JSON.stringify(key)} (${file})`);
    expect(
      missing,
      `Add these strings to every locale:\n  ${missing.join('\n  ')}`
    ).toEqual([]);
  });
});
