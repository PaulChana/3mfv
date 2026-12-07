import {execFileSync} from 'child_process';

interface RustPackage {
  id: string;
  name: string;
  version: string;
  license?: string;
  repository?: string;
}

interface ResolvedDependency {
  pkg: string;
  dep_kinds: {kind: string | null; target: string | null}[];
}

interface ResolvedNode {
  id: string;
  deps: ResolvedDependency[];
}

type ShippedPlatform = NonNullable<LicenceEntry['platform']>;

const shippedPlatformCfgs: Record<ShippedPlatform, Set<string>> = {
  macos: new Set([
    'unix',
    'target_os="macos"',
    'target_vendor="apple"',
    'target_family="unix"',
  ]),
};

function splitCfgArguments(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const character of text) {
    if (character === '(') depth++;
    if (character === ')') depth--;
    if (character === ',' && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += character;
    }
  }
  if (current.trim().length > 0) parts.push(current);
  return parts.map((part) => part.trim());
}

function cfgHolds(expression: string, cfgs: Set<string>): boolean {
  const call = /^(all|any|not)\((.*)\)$/s.exec(expression.trim());
  if (call) {
    const operands = splitCfgArguments(call[2]).map((operand) =>
      cfgHolds(operand, cfgs)
    );
    if (call[1] === 'all') return operands.every(Boolean);
    if (call[1] === 'any') return operands.some(Boolean);
    return !operands[0];
  }
  return cfgs.has(expression.replace(/\s+/g, ''));
}

function platformsForTarget(target: string | null): ShippedPlatform[] {
  const platforms = Object.keys(shippedPlatformCfgs) as ShippedPlatform[];
  if (target === null) return platforms;
  const cfg = /^cfg\((.*)\)$/s.exec(target);
  return platforms.filter((platform) =>
    cfg
      ? cfgHolds(cfg[1], shippedPlatformCfgs[platform])
      : target.includes(platform === 'macos' ? 'apple-darwin' : 'windows')
  );
}
import {existsSync, readFileSync} from 'fs';
import {join} from 'path';
import type {LicenceEntry} from './licenseCatalogue.ts';
import type {RequiredNotice} from './buildNotices.ts';
import {
  cppCatalogue,
  modelCatalogue,
  shippingDevDependencies,
  frontendDisplayNames,
  frontendLicenceOverrides,
} from './licenseCatalogue.ts';
import {
  detectLicenceFamily,
  discoverCppPackages,
  familyOf,
  platformDependencyDirs,
  readJson,
  repoRoot,
  shortVersion,
} from './licenseSources.ts';

function cppEntries(problems: string[]): LicenceEntry[] {
  const discovered = discoverCppPackages();
  const seen = new Set();
  const entries: LicenceEntry[] = [];

  for (const pkg of discovered) {
    seen.add(pkg.key);
    const declared = cppCatalogue[pkg.key];
    if (!declared) {
      problems.push(
        `C++ dependency "${pkg.key}" (${pkg.repository ?? 'no repository'}) is not in ` +
          `licenseCatalogue.ts. Add it with its licence, or mark it { tooling: '...' }.`
      );
      continue;
    }
    if (declared.tooling || declared.proprietary) continue;
    if (!declared.name || !declared.license) {
      problems.push(
        `C++ dependency "${pkg.key}" is catalogued without a name or licence.`
      );
      continue;
    }

    const detected = detectLicenceFamily(pkg.key);
    if (detected) {
      const families = detected.families.map((entry) => entry.family);
      if (!families.includes(familyOf(declared.license))) {
        const seen = detected.families
          .map((entry) => `${entry.file} looks like ${entry.family}`)
          .join(', ');
        problems.push(
          `C++ dependency "${pkg.key}" is declared ${declared.license} but ${seen}.`
        );
      }
    }

    entries.push({
      name: declared.name,
      version: shortVersion(pkg.tag),
      url: declared.url ?? `https://${pkg.host}/${pkg.repository}`,
      license: declared.license,
      category: 'C++',
    });
  }

  for (const key of Object.keys(cppCatalogue)) {
    if (!seen.has(key)) {
      problems.push(
        `licenseCatalogue.ts lists "${key}" but no CMake package declares it any more. ` +
          `Remove it.`
      );
    }
  }

  if (platformDependencyDirs().length === 0) {
    problems.push(
      'No fetched dependencies found under cmake/generated/dependencies, so declared ' +
        'licences could not be verified against upstream. Configure CMake first.'
    );
  }

  return entries;
}

function rustEntries(problems: string[]): LicenceEntry[] {
  let metadata;
  try {
    const raw = execFileSync('cargo', ['metadata', '--format-version', '1'], {
      cwd: join(repoRoot, 'frontend', 'src-tauri'),
      encoding: 'utf-8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    metadata = JSON.parse(raw);
  } catch {
    problems.push(
      'Could not run "cargo metadata"; Rust licences could not be collected.'
    );
    return [];
  }

  const root: ResolvedNode = metadata.resolve.nodes.find(
    (node: ResolvedNode) => node.id === metadata.resolve.root
  );
  const packagesById = new Map<string, RustPackage>(
    metadata.packages.map((pkg: RustPackage) => [pkg.id, pkg])
  );

  return root.deps.flatMap((dependency): LicenceEntry[] => {
    const shippedPlatforms = new Set(
      dependency.dep_kinds
        .filter((depKind) => depKind.kind === null)
        .flatMap((depKind) => platformsForTarget(depKind.target))
    );
    if (shippedPlatforms.size === 0) return [];
    const pkg = packagesById.get(dependency.pkg)!;
    if (!pkg.license)
      problems.push(`Rust crate "${pkg.name}" declares no licence.`);
    const platform =
      shippedPlatforms.size === 1 && Object.keys(shippedPlatformCfgs).length > 1
        ? [...shippedPlatforms][0]
        : undefined;
    return [
      {
        name: pkg.name,
        version: pkg.version,
        url: pkg.repository ?? `https://crates.io/crates/${pkg.name}`,
        license: (pkg.license ?? 'unknown').replace(/ OR /g, '/'),
        category: 'Rust',
        ...(platform ? {platform} : {}),
      },
    ];
  });
}

function frontendEntries(problems: string[]): LicenceEntry[] {
  const manifest = readJson(join('frontend', 'package.json'));
  const names = [
    ...Object.keys(manifest.dependencies ?? {}),
    ...shippingDevDependencies,
  ];

  return [...new Set(names)]
    .map((name: string): LicenceEntry | null => {
      const packagePath = join(
        repoRoot,
        'frontend',
        'node_modules',
        name,
        'package.json'
      );
      if (!existsSync(packagePath)) {
        problems.push(
          `Frontend dependency "${name}" is not installed; run npm install.`
        );
        return null;
      }
      const pkg = JSON.parse(readFileSync(packagePath, 'utf-8'));
      const override = frontendLicenceOverrides[name];
      if (!pkg.license && !override) {
        problems.push(
          `Frontend dependency "${name}" declares no licence in its package.json. ` +
            `Add it to frontendLicenceOverrides in licenseCatalogue.ts.`
        );
      }
      const repository =
        typeof pkg.repository === 'string'
          ? pkg.repository
          : (pkg.repository?.url ?? '');
      let url = repository
        .replace(/^git\+/, '')
        .replace(/\.git$/, '')
        .replace(/^git:\/\//, 'https://')
        .replace(/^git@github\.com:/, 'https://github.com/');
      if (url && !/^https?:\/\//.test(url)) {
        url = `https://github.com/${url.replace(/^github:/, '')}`;
      }
      return {
        name: frontendDisplayNames[name] ?? name,
        version: pkg.version,
        url: url || pkg.homepage || `https://www.npmjs.com/package/${name}`,
        license: pkg.license ?? override ?? 'unknown',
        category: 'Frontend',
      };
    })
    .filter((entry): entry is LicenceEntry => entry !== null);
}

export function collectLicenses(): {
  entries: LicenceEntry[];
  problems: string[];
} {
  const problems: string[] = [];
  const entries = [
    ...cppEntries(problems),
    ...modelCatalogue,
    ...rustEntries(problems),
    ...frontendEntries(problems),
  ];

  const order = {'C++': 0, 'Models': 1, 'Rust': 2, 'Frontend': 3};
  entries.sort(
    (a, b) =>
      order[a.category] - order[b.category] ||
      a.name.localeCompare(b.name, undefined, {sensitivity: 'base'})
  );

  return {entries, problems};
}

export function renderLicenses(
  entries: LicenceEntry[],
  notices: RequiredNotice[]
): string {
  const lines = [
    'export interface RequiredNotice {',
    '  id: string;',
    '  title: string;',
    '  summary: string;',
    '  text?: string;',
    '}',
    '',
    `export const requiredNotices: RequiredNotice[] = ${JSON.stringify(notices, null, 2)};`,
    '',
    'export interface LicenseEntry {',
    '  name: string;',
    '  version: string;',
    '  url: string;',
    '  license: string;',
    "  category: 'C++' | 'Models' | 'Rust' | 'Frontend';",
    "  platform?: 'macos' | 'windows';",
    '}',
    '',
    'export const licenses: LicenseEntry[] = [',
  ];
  for (const entry of entries) {
    lines.push('  {');
    lines.push(`    name: '${entry.name.replace(/'/g, "\\'")}',`);
    lines.push(`    version: '${entry.version}',`);
    lines.push(`    url: '${entry.url}',`);
    lines.push(`    license: '${entry.license.replace(/'/g, "\\'")}',`);
    lines.push(`    category: '${entry.category}',`);
    if (entry.platform) lines.push(`    platform: '${entry.platform}',`);
    lines.push('  },');
  }
  lines.push('];');
  lines.push('');
  return lines.join('\n');
}
