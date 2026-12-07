import {existsSync, readFileSync, writeFileSync} from 'fs';
import {join, relative, sep} from 'path';
import type {Plugin} from 'vite';
import {
  bundledPackagesPath,
  collectNotices,
  noticesPath,
  renderNoticesHtml,
  type BundledPackage,
} from './buildNotices.ts';
import {repoRoot} from './licenseSources.ts';

const frontendDir = join(repoRoot, 'frontend');
const viteHelperIds = ['vite/preload-helper', 'vite/modulepreload-polyfill'];

export function packageDirOf(id: string): string | null {
  const cleaned = id.replace(/^\0/, '').split('?')[0].replace(/\\/g, '/');
  if (viteHelperIds.some((helper) => cleaned.includes(helper))) {
    return join(frontendDir, 'node_modules', 'vite');
  }
  const marker = '/node_modules/';
  const index = cleaned.lastIndexOf(marker);
  if (index < 0) return null;
  const rest = cleaned.slice(index + marker.length).split('/');
  const depth = rest[0].startsWith('@') ? 2 : 1;
  return (
    cleaned.slice(0, index + marker.length) + rest.slice(0, depth).join('/')
  );
}

function describe(dir: string): BundledPackage | null {
  const manifestPath = join(dir, 'package.json');
  if (!existsSync(manifestPath)) return null;
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
  return {
    name: manifest.name,
    version: manifest.version,
    path: relative(frontendDir, dir).split(sep).join('/'),
  };
}

export function bundledPackages(): Plugin {
  let isClientBuild = false;
  const packageDirs = new Set<string>();

  return {
    name: 'threemfv-bundled-packages',
    apply: 'build',
    configResolved(config) {
      isClientBuild = !config.build.ssr;
    },
    generateBundle(_options, bundle) {
      if (!isClientBuild) return;
      for (const output of Object.values(bundle)) {
        if (output.type !== 'chunk') continue;
        for (const [id, module] of Object.entries(output.modules)) {
          if (module.renderedLength === 0) continue;
          const dir = packageDirOf(id);
          if (dir) packageDirs.add(dir);
        }
      }
    },
    closeBundle() {
      if (!isClientBuild || packageDirs.size === 0) return;
      const packages = [...packageDirs]
        .map(describe)
        .filter((pkg): pkg is BundledPackage => pkg !== null)
        .sort((a, b) => a.path.localeCompare(b.path));
      const serialised = `${JSON.stringify(packages, null, 2)}\n`;
      const previous = existsSync(bundledPackagesPath)
        ? readFileSync(bundledPackagesPath, 'utf-8')
        : '';
      if (serialised === previous) return;

      const {notices, sections, problems} = collectNotices(packages);
      if (problems.length > 0) {
        throw new Error(
          `Third-party notices could not be regenerated:\n${problems
            .map((problem) => `  - ${problem}`)
            .join('\n')}`
        );
      }
      writeFileSync(noticesPath, renderNoticesHtml(notices, sections), 'utf-8');
      writeFileSync(bundledPackagesPath, serialised, 'utf-8');
      this.info?.(
        `Bundled npm packages changed; regenerated ${relative(frontendDir, noticesPath)}`
      );
    },
  };
}
