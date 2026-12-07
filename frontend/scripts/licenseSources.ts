import {readFileSync, readdirSync, existsSync, statSync} from 'fs';
import {dirname, join} from 'path';
import {fileURLToPath} from 'url';

export interface CmakePackage {
  key: string;
  repository: string | null;
  host: string;
  tag: string | null;
}

export interface DetectedLicence {
  families: {family: string; file: string}[];
  dir: string;
}

const here = dirname(fileURLToPath(import.meta.url));
export const repoRoot = join(here, '..', '..');
const packagesDir = join(repoRoot, 'cmake', 'source', 'packages');
const cmakeSourceDir = join(repoRoot, 'cmake', 'source');
const dependenciesDir = join(repoRoot, 'cmake', 'generated', 'dependencies');

function cmakeFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, {withFileTypes: true}).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return cmakeFiles(full);
    return entry.name.endsWith('.cmake') ? [full] : [];
  });
}

function versionVariables(source: string): Map<string, string> {
  const variables = new Map<string, string>();
  for (const match of source.matchAll(
    /set\s*\(\s*([A-Za-z0-9_]*VERSION)\s+([^\s)]+)/gi
  )) {
    variables.set(match[1], match[2]);
  }
  return variables;
}

function parseCpmAddPackage(source: string): CmakePackage[] {
  const found = [];
  const variables = versionVariables(source);
  const fallbackVersion =
    variables.size === 1 ? [...variables.values()][0] : null;
  const blocks = source.matchAll(/cpmaddpackage\s*\(([\s\S]*?)\)/gi);
  for (const block of blocks) {
    const tokens = block[1].split(/\s+/).filter(Boolean);
    const valueOf = (key: string): string | null => {
      const index = tokens.indexOf(key);
      return index >= 0 ? tokens[index + 1] : null;
    };
    const key = valueOf('NAME');
    if (!key) continue;
    if (!key) continue;
    const declaredTag = valueOf('GIT_TAG') ?? valueOf('VERSION');
    const resolved = declaredTag?.startsWith('${')
      ? variables.get(declaredTag.slice(2, -1))
      : declaredTag;
    found.push({
      key,
      repository: valueOf('GITHUB_REPOSITORY') ?? valueOf('GITLAB_REPOSITORY'),
      host: valueOf('GITLAB_REPOSITORY') ? 'gitlab.com' : 'github.com',
      tag: resolved ?? fallbackVersion,
    });
  }
  return found;
}

function parseShorthand(source: string): CmakePackage[] {
  const found: CmakePackage[] = [];
  const calls = source.matchAll(
    /threemfv_add_package\s*\(\s*"(gh|gl):([^"#@]+)([#@])([^"]+)"/gi
  );
  for (const call of calls) {
    const repository = call[2];
    found.push({
      key: repository.split('/')[1],
      repository,
      host: call[1] === 'gl' ? 'gitlab.com' : 'github.com',
      tag: call[4],
    });
  }
  return found;
}

export function discoverCppPackages(): CmakePackage[] {
  const byKey = new Map<string, CmakePackage>();
  const files = [...cmakeFiles(packagesDir), ...cmakeFiles(cmakeSourceDir)];
  for (const file of new Set(files)) {
    const source = readFileSync(file, 'utf-8');
    for (const pkg of [
      ...parseCpmAddPackage(source),
      ...parseShorthand(source),
    ]) {
      if (!byKey.has(pkg.key)) byKey.set(pkg.key, pkg);
    }
  }
  return [...byKey.values()].sort((a, b) =>
    a.key.localeCompare(b.key, undefined, {sensitivity: 'base'})
  );
}

function cmakeCacheSourceDirs(): Map<string, string> {
  const dirs = new Map<string, string>();
  for (const config of ['Debug', 'Release']) {
    const cache = join(
      repoRoot,
      'cmake',
      'generated',
      'build',
      config,
      'CMakeCache.txt'
    );
    if (!existsSync(cache)) continue;
    for (const match of readFileSync(cache, 'utf-8').matchAll(
      /^CPM_PACKAGE_(.+)_SOURCE_DIR:INTERNAL=(.+)$/gm
    )) {
      dirs.set(match[1], match[2].trim());
    }
  }
  return dirs;
}

export function packageSourceDir(key: string): string | null {
  const recorded = cmakeCacheSourceDirs().get(key);
  if (recorded && existsSync(recorded)) return recorded;
  const revisions = platformDependencyDirs()
    .map((platformDir) => join(platformDir, key))
    .filter((packageDir) => existsSync(packageDir))
    .flatMap((packageDir) =>
      readdirSync(packageDir, {withFileTypes: true})
        .filter((entry) => entry.isDirectory())
        .map((entry) => join(packageDir, entry.name))
    )
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  return revisions[0] ?? null;
}

export function platformDependencyDirs(): string[] {
  if (!existsSync(dependenciesDir)) return [];
  return readdirSync(dependenciesDir, {withFileTypes: true})
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(dependenciesDir, entry.name));
}

const licencePatterns: [RegExp, string][] = [
  [/^\s*Mozilla Public License,? Version 2/im, 'MPL'],
  [/^\s*Mozilla Public License\s+Version 1\.1/im, 'MPL'],
  [/^\s*GNU AFFERO GENERAL PUBLIC LICENSE/im, 'AGPL'],
  [/^\s*GNU LESSER GENERAL PUBLIC LICENSE/im, 'LGPL'],
  [/^\s*GNU GENERAL PUBLIC LICENSE/im, 'GPL'],
  [/^\s*Apache License/im, 'Apache-2.0'],
  [/\bMIT No Attribution\b/i, 'MIT-0'],
  [/MIT License|Permission is hereby granted, free of charge/i, 'MIT'],
  [/Redistribution and use in source and binary/i, 'BSD'],
];

export function detectLicenceFamily(key: string): DetectedLicence | null {
  for (const platformDir of platformDependencyDirs()) {
    const packageDir = join(platformDir, key);
    if (!existsSync(packageDir)) continue;
    for (const revision of readdirSync(packageDir)) {
      const revisionDir = join(packageDir, revision);
      let files;
      try {
        files = readdirSync(revisionDir, {withFileTypes: true})
          .filter((entry) => entry.isFile())
          .map((entry) => entry.name);
      } catch {
        continue;
      }
      const candidates = files
        .filter((name) => /^(LICENSE|COPYING)/i.test(name))
        .sort((a, b) => {
          const rank = (name: string) => (/^LICENSE/i.test(name) ? 0 : 1);
          return rank(a) - rank(b) || a.localeCompare(b);
        });
      const found: {family: string; file: string}[] = [];
      for (const candidate of candidates) {
        const text = readFileSync(join(revisionDir, candidate), 'utf-8').slice(
          0,
          8000
        );
        for (const [pattern, family] of licencePatterns) {
          if (pattern.test(text)) {
            found.push({family, file: candidate});
            break;
          }
        }
      }
      if (found.length > 0) return {families: found, dir: revisionDir};
    }
  }
  return null;
}

export function familyOf(declared: string): string {
  if (/^Proprietary/i.test(declared)) return 'Proprietary';
  if (/AGPL/.test(declared)) return 'AGPL';
  if (/LGPL/.test(declared)) return 'LGPL';
  if (/GPL/.test(declared)) return 'GPL';
  if (/MPL/.test(declared)) return 'MPL';
  if (/Apache/.test(declared)) return 'Apache-2.0';
  if (/MIT-0/.test(declared)) return 'MIT-0';
  if (/MIT/.test(declared)) return 'MIT';
  if (/BSD|ISC/.test(declared)) return 'BSD';
  return declared;
}

export function shortVersion(tag: string | null | undefined): string {
  if (!tag) return 'unknown';
  return /^[0-9a-f]{12,40}$/i.test(tag) ? tag.slice(0, 7) : tag;
}

export function readJson(relativePath: string): Record<string, unknown> {
  return JSON.parse(readFileSync(join(repoRoot, relativePath), 'utf-8'));
}

export function cargoDependencies(): string[] {
  const text = readFileSync(
    join(repoRoot, 'frontend', 'src-tauri', 'Cargo.toml'),
    'utf-8'
  );
  const section = text.split(/^\[dependencies\]$/m)[1];
  if (!section) return [];
  const body = section.split(/^\[/m)[0];
  const names: string[] = [];
  for (const line of body.split('\n')) {
    const match = line.match(/^\s*([A-Za-z0-9_-]+)\s*=/);
    if (match) names.push(match[1]);
  }
  return names;
}
