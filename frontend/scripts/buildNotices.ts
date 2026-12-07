import {execFileSync} from 'child_process';
import {existsSync, mkdtempSync, readFileSync, readdirSync, rmSync} from 'fs';
import {tmpdir} from 'os';
import {dirname, join} from 'path';
import {
  cppCatalogue,
  frontendLicenceOverrides,
  frontendLicenceTextFromCrate,
  rustCratesWithPerFileLicences,
} from './licenseCatalogue.ts';
import type {PerFileLicence} from './licenseCatalogue.ts';
import {
  discoverCppPackages,
  packageSourceDir,
  repoRoot,
  shortVersion,
} from './licenseSources.ts';

export interface RequiredNotice {
  id: string;
  title: string;
  summary: string;
  text?: string;
}

export interface NoticePackage {
  name: string;
  version: string;
  url: string;
  license: string;
  text: string;
}

export interface NoticeSection {
  id: string;
  title: string;
  packages: NoticePackage[];
}

export interface BundledPackage {
  name: string;
  version: string;
  path: string;
}

interface CargoAboutLicence {
  id: string;
  text: string;
  used_by: {
    crate: {
      name: string;
      version: string;
      repository?: string | null;
      manifest_path?: string;
    };
  }[];
}

export const noticesPath = join(
  repoRoot,
  'frontend',
  'src-tauri',
  'legal',
  'THIRD_PARTY_NOTICES.html'
);

export const bundledPackagesPath = join(
  repoRoot,
  'frontend',
  'src',
  'lib',
  'generated',
  'bundledPackages.json'
);

const licenceFilePattern = /^(LICEN[CS]E|COPYING|NOTICE)/i;

function readLicenceFiles(dir: string, files: string[]): string {
  return files
    .map((file) => readFileSync(join(dir, file), 'utf-8').trim())
    .join('\n\n');
}

function defaultLicenceFiles(dir: string): string[] {
  return readdirSync(dir, {withFileTypes: true})
    .filter((entry) => entry.isFile() && licenceFilePattern.test(entry.name))
    .map((entry) => entry.name)
    .sort();
}

function leadingComment(path: string): string {
  const source = readFileSync(path, 'utf-8');
  const match = source.match(/^\s*\/\*([\s\S]*?)\*\//);
  if (!match) return '';
  const lines = match[1].split('\n');
  const indent = Math.min(
    ...lines
      .filter((line) => line.trim().length > 0)
      .slice(1)
      .map((line) => line.match(/^\s*/)?.[0].length ?? 0)
  );
  return lines
    .map((line, index) => (index === 0 ? line.trim() : line.slice(indent)))
    .join('\n')
    .trim();
}

function cppLicenceText(key: string, problems: string[]): string {
  const declared = cppCatalogue[key];
  const dir = packageSourceDir(key);
  if (!dir) {
    problems.push(
      `C++ dependency "${key}" has no fetched source, so its licence text ` +
        'could not be read. Configure CMake first.'
    );
    return '';
  }
  if (declared?.licenceFromHeader) {
    const text = leadingComment(join(dir, declared.licenceFromHeader));
    if (!text) {
      problems.push(
        `C++ dependency "${key}" has no licence comment at the top of ` +
          `${declared.licenceFromHeader}.`
      );
    }
    return text;
  }
  const files = declared?.licenceFiles ?? defaultLicenceFiles(dir);
  const missing = files.filter((file) => !existsSync(join(dir, file)));
  if (files.length === 0 || missing.length > 0) {
    problems.push(
      `C++ dependency "${key}" is missing its licence file ` +
        `(${missing.join(', ') || 'no LICENSE or COPYING file'} in ${dir}). ` +
        'Set licenceFiles or licenceFromHeader in licenseCatalogue.ts.'
    );
    return '';
  }
  return readLicenceFiles(dir, files);
}

function cppPackages(problems: string[]): NoticePackage[] {
  return discoverCppPackages()
    .filter((pkg) => {
      const declared = cppCatalogue[pkg.key];
      return declared && !declared.tooling && !declared.proprietary;
    })
    .map((pkg) => {
      const declared = cppCatalogue[pkg.key];
      return {
        name: declared.name ?? pkg.key,
        version: shortVersion(pkg.tag),
        url: declared.url ?? `https://${pkg.host}/${pkg.repository}`,
        license: declared.license ?? 'unknown',
        text: cppLicenceText(pkg.key, problems),
      };
    });
}

function rustPackages(problems: string[]): NoticePackage[] {
  const tauriDir = join(repoRoot, 'frontend', 'src-tauri');
  const outputDir = mkdtempSync(join(tmpdir(), 'threemfv-cargo-about-'));
  const outputFile = join(outputDir, 'licences.json');
  let raw: string;
  try {
    execFileSync(
      'cargo',
      [
        'about',
        'generate',
        '--format',
        'json',
        '--config',
        join(tauriDir, 'about.toml'),
        '--output-file',
        outputFile,
      ],
      {
        cwd: tauriDir,
        encoding: 'utf-8',
        maxBuffer: 256 * 1024 * 1024,
        stdio: ['ignore', 'pipe', 'pipe'],
      }
    );
    raw = readFileSync(outputFile, 'utf-8');
  } catch (error) {
    const stderr = (error as {stderr?: string}).stderr ?? '';
    problems.push(
      'Could not run "cargo about generate"; Rust licence texts could not be ' +
        'collected. Install it with "cargo install cargo-about --locked ' +
        `--features cli".\n${stderr.trim()}`
    );
    return [];
  } finally {
    rmSync(outputDir, {recursive: true, force: true});
  }

  const licences: CargoAboutLicence[] = JSON.parse(raw).licenses;
  const packages = licences.flatMap((licence) =>
    licence.used_by.map(({crate}) => ({
      name: crate.name,
      version: crate.version,
      url: crate.repository || `https://crates.io/crates/${crate.name}`,
      license: licence.id,
      text: licence.text.trim(),
      manifestPath: crate.manifest_path,
    }))
  );
  return [
    ...packages.map(({name, version, url, license, text}) => ({
      name,
      version,
      url,
      license,
      text,
    })),
    ...perFileLicencePackages(packages, problems),
  ];
}

const sourceFilePattern = /\.(rs|c|h|inl|pl|S|asm)$/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, {withFileTypes: true})
    .flatMap((entry) => {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) return sourceFiles(full);
      return sourceFilePattern.test(entry.name) ? [full] : [];
    })
    .sort();
}

export function licenceHeader(source: string): string {
  const lines = withUnixLineEndings(source).split('\n');
  let index = 0;
  while (index < lines.length && /^#!/.test(lines[index])) index++;
  const header: string[] = [];
  let inBlock = false;
  for (; index < lines.length; index++) {
    const line = lines[index];
    if (inBlock) {
      const end = line.indexOf('*/');
      const body = end >= 0 ? line.slice(0, end) : line;
      header.push(body.replace(/^\s*\*\s?/, ''));
      if (end >= 0) inBlock = false;
      continue;
    }
    if (/^\s*\/\*/.test(line)) {
      const rest = line.replace(/^\s*\/\*+\s?/, '');
      const end = rest.indexOf('*/');
      header.push(end >= 0 ? rest.slice(0, end) : rest);
      inBlock = end < 0;
      continue;
    }
    const comment = line.match(/^\s*(?:\/\/|#(?=\s|$)|;(?=\s|$))\s?(.*)$/);
    if (comment) {
      header.push(comment[1]);
      continue;
    }
    if (line.trim() === '' && header.length === 0) continue;
    break;
  }
  return header
    .map((line) => line.trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const copyrightLinePattern = /^\s*(Portions\s+)?(Copyright\b|\([cC]\)\s)/;

export function groupPerFileLicences(
  headers: string[],
  marker: RegExp
): string[] {
  const byBody = new Map<string, Set<string>>();
  for (const header of headers) {
    if (!marker.test(header)) continue;
    const lines = header.split('\n');
    const copyrights = lines
      .filter((line) => copyrightLinePattern.test(line))
      .map((line) => line.trim());
    const body = lines
      .filter((line) => !copyrightLinePattern.test(line))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    const holders = byBody.get(body) ?? new Set<string>();
    for (const copyright of copyrights) holders.add(copyright);
    byBody.set(body, holders);
  }
  return [...byBody.entries()]
    .map(([body, holders]) =>
      [[...holders].sort().join('\n'), body].filter(Boolean).join('\n\n')
    )
    .sort();
}

function perFileLicencePackages(
  packages: (NoticePackage & {manifestPath?: string})[],
  problems: string[]
): NoticePackage[] {
  return Object.entries(rustCratesWithPerFileLicences).flatMap(
    ([crateName, perFile]: [string, PerFileLicence]) => {
      const crate = packages.find((pkg) => pkg.name === crateName);
      if (!crate) {
        problems.push(
          `licenseCatalogue.ts lists "${crateName}" for per-file licences, but ` +
            'it is no longer a dependency. Remove it.'
        );
        return [];
      }
      if (!crate.manifestPath || !existsSync(crate.manifestPath)) {
        problems.push(
          `The sources of "${crateName}" could not be found, so its per-file ` +
            'licence headers could not be read. Run cargo fetch.'
        );
        return [];
      }
      const headers = sourceFiles(dirname(crate.manifestPath)).map((path) =>
        licenceHeader(readFileSync(path, 'utf-8'))
      );
      const texts = groupPerFileLicences(headers, perFile.marker);
      if (texts.length === 0) {
        problems.push(
          `No ${perFile.license} licence headers were found in the sources of ` +
            `"${crateName}".`
        );
      }
      const known = new Set(
        packages.filter((pkg) => pkg.name === crateName).map((pkg) => pkg.text)
      );
      return texts
        .filter((text) => !known.has(text))
        .map((text) => ({
          name: crate.name,
          version: crate.version,
          url: crate.url,
          license: perFile.license,
          text,
        }));
    }
  );
}

export function readBundledPackages(): BundledPackage[] | null {
  if (!existsSync(bundledPackagesPath)) return null;
  return JSON.parse(readFileSync(bundledPackagesPath, 'utf-8'));
}

function frontendPackages(
  bundled: BundledPackage[] | null,
  rust: NoticePackage[],
  problems: string[]
): NoticePackage[] {
  if (!bundled) {
    problems.push(
      'src/lib/generated/bundledPackages.json is missing. Run "npm run build" ' +
        'to record which npm packages are bundled into the app.'
    );
    return [];
  }
  return bundled.map((pkg) => {
    const dir = join(repoRoot, 'frontend', pkg.path);
    if (!existsSync(join(dir, 'package.json'))) {
      problems.push(
        `Bundled frontend package "${pkg.name}" is not installed at ${pkg.path}; ` +
          'run npm install.'
      );
      return {...pkg, url: '', license: 'unknown', text: ''};
    }
    const manifest = JSON.parse(
      readFileSync(join(dir, 'package.json'), 'utf-8')
    );
    const files = defaultLicenceFiles(dir);
    const crate = frontendLicenceTextFromCrate[pkg.name];
    const crateText = crate
      ? rust.find((candidate) => candidate.name === crate)?.text
      : undefined;
    if (files.length === 0 && !crateText) {
      problems.push(
        `Bundled frontend package "${pkg.name}" ships no LICENSE file in ${pkg.path}. ` +
          'Add it to frontendLicenceTextFromCrate in licenseCatalogue.ts if a ' +
          'Rust crate from the same project carries the text.'
      );
    }
    const repository =
      typeof manifest.repository === 'string'
        ? manifest.repository
        : (manifest.repository?.url ?? '');
    const url = repository
      .replace(/^git\+/, '')
      .replace(/\.git$/, '')
      .replace(/^git:\/\//, 'https://')
      .replace(/^git@github\.com:/, 'https://github.com/');
    return {
      name: pkg.name,
      version: pkg.version,
      url: /^https?:\/\//.test(url)
        ? url
        : `https://www.npmjs.com/package/${pkg.name}`,
      license:
        manifest.license ?? frontendLicenceOverrides[pkg.name] ?? 'unknown',
      text: files.length > 0 ? readLicenceFiles(dir, files) : (crateText ?? ''),
    };
  });
}

export function requiredNotices(problems: string[]): RequiredNotice[] {
  return noticesFromDependencies(problems).map((notice) => ({
    ...notice,
    text:
      notice.text === undefined ? undefined : withUnixLineEndings(notice.text),
  }));
}

function noticesFromDependencies(_problems: string[]): RequiredNotice[] {
  return [
    {
      id: 'mpl',
      title: 'Mozilla Public License components',
      summary:
        'The Rust crates listed under the Mozilla Public License 2.0 are used ' +
        'unmodified. Their source code is available from the repository ' +
        'linked next to each one in the complete list of licence texts.',
    },
  ];
}

function byName(a: NoticePackage, b: NoticePackage): number {
  return (
    a.name.localeCompare(b.name, undefined, {sensitivity: 'base'}) ||
    a.version.localeCompare(b.version)
  );
}

export function collectNotices(
  bundled: BundledPackage[] | null = readBundledPackages()
): {
  notices: RequiredNotice[];
  sections: NoticeSection[];
  problems: string[];
} {
  const problems: string[] = [];
  const notices = requiredNotices(problems);
  const rust = rustPackages(problems);
  const sections: NoticeSection[] = [
    {id: 'cpp', title: 'C++ libraries', packages: cppPackages(problems)},
    {id: 'rust', title: 'Rust crates', packages: rust},
    {
      id: 'frontend',
      title: 'Frontend packages',
      packages: frontendPackages(bundled, rust, problems),
    },
  ];
  for (const section of sections) {
    section.packages.sort(byName);
    for (const pkg of section.packages) {
      pkg.text = withUnixLineEndings(pkg.text);
      if (!pkg.text) {
        problems.push(`${section.title}: "${pkg.name}" has no licence text.`);
      }
    }
  }
  return {notices, sections, problems};
}

export function withUnixLineEndings(text: string): string {
  return text.replace(/\r\n?/g, '\n');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderSection(section: NoticeSection): string[] {
  const groups = new Map<string, NoticePackage[]>();
  for (const pkg of section.packages) {
    const key = `${pkg.license}\u0000${pkg.text}`;
    groups.set(key, [...(groups.get(key) ?? []), pkg]);
  }
  const lines = [
    `<section id="${section.id}">`,
    `<h2>${escapeHtml(section.title)}</h2>`,
  ];
  for (const [key, packages] of groups) {
    const [license, text] = key.split('\u0000');
    lines.push('<article class="licence">');
    lines.push('<ul class="packages">');
    for (const pkg of packages) {
      lines.push(
        `<li><a href="${escapeHtml(pkg.url)}">${escapeHtml(pkg.name)}</a> ` +
          `<span class="version">${escapeHtml(pkg.version)}</span> ` +
          `<span class="id">${escapeHtml(license)}</span></li>`
      );
    }
    lines.push('</ul>');
    lines.push(`<pre>${escapeHtml(text)}</pre>`);
    lines.push('</article>');
  }
  lines.push('</section>');
  return lines;
}

const styles = `
:root { color-scheme: light dark; --text: #1d1d1f; --muted: #6e6e73; --background: #ffffff; --panel: #f5f5f7; --border: #d2d2d7; --link: #0066cc; }
@media (prefers-color-scheme: dark) { :root { --text: #f5f5f7; --muted: #a1a1a6; --background: #1c1c1e; --panel: #2c2c2e; --border: #3a3a3c; --link: #4da3ff; } }
body { margin: 0; padding: 2rem 1.5rem 4rem; background: var(--background); color: var(--text); font: 14px/1.5 -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif; }
main { max-width: 56rem; margin: 0 auto; }
h1 { font-size: 1.75rem; margin: 0 0 0.5rem; }
h2 { font-size: 1.25rem; margin: 2.5rem 0 1rem; padding-bottom: 0.25rem; border-bottom: 1px solid var(--border); }
h3 { font-size: 1rem; margin: 1.5rem 0 0.25rem; }
p { margin: 0.25rem 0 0.75rem; }
a { color: var(--link); }
nav ul { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 0.5rem 1.25rem; }
.licence { margin: 0 0 1.5rem; }
.packages { list-style: none; padding: 0; margin: 0 0 0.5rem; columns: 2 18rem; }
.version, .id { color: var(--muted); font-size: 0.85em; }
pre { white-space: pre-wrap; overflow-wrap: anywhere; background: var(--panel); border: 1px solid var(--border); border-radius: 6px; padding: 0.75rem 1rem; font: 12px/1.45 ui-monospace, Menlo, monospace; margin: 0; }
`.trim();

export function renderNoticesHtml(
  notices: RequiredNotice[],
  sections: NoticeSection[]
): string {
  const lines = [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<title>3mfv third-party notices</title>',
    `<style>\n${styles}\n</style>`,
    '</head>',
    '<body>',
    '<main>',
    '<h1>Third-party notices</h1>',
    '<p>3mfv includes software from the third parties listed ' +
      'below. Each is reproduced with its copyright notice and the full text ' +
      'of the licence it is distributed under.</p>',
    '<nav><ul>',
    '<li><a href="#required">Required notices</a></li>',
    ...sections.map(
      (section) =>
        `<li><a href="#${section.id}">${escapeHtml(section.title)}</a></li>`
    ),
    '</ul></nav>',
    '<section id="required">',
    '<h2>Required notices</h2>',
  ];
  for (const notice of notices) {
    lines.push(`<h3 id="${notice.id}">${escapeHtml(notice.title)}</h3>`);
    lines.push(`<p>${escapeHtml(notice.summary)}</p>`);
    if (notice.text) lines.push(`<pre>${escapeHtml(notice.text)}</pre>`);
  }
  lines.push('</section>');
  for (const section of sections) lines.push(...renderSection(section));
  lines.push('</main>', '</body>', '</html>', '');
  return lines.join('\n');
}
