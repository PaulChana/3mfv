import {mkdirSync, writeFileSync} from 'fs';
import {dirname, join} from 'path';
import {fileURLToPath} from 'url';
import {collectLicenses, renderLicenses} from './buildLicenses.ts';
import {
  collectNotices,
  noticesPath,
  renderNoticesHtml,
} from './buildNotices.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outputDir = join(here, '..', 'src', 'lib', 'generated');
const outputFile = join(outputDir, 'licenses.ts');

const {entries, problems: licenceProblems} = collectLicenses();
const {notices, sections, problems: noticeProblems} = collectNotices();
const problems = [...licenceProblems, ...noticeProblems];

if (problems.length > 0) {
  console.error('Licence list is out of date:\n');
  for (const problem of problems) console.error(`  - ${problem}`);
  console.error('');
  process.exit(1);
}

mkdirSync(outputDir, {recursive: true});
writeFileSync(outputFile, renderLicenses(entries, notices), 'utf-8');
console.log(`Wrote ${entries.length} licence entries to ${outputFile}`);

mkdirSync(dirname(noticesPath), {recursive: true});
writeFileSync(noticesPath, renderNoticesHtml(notices, sections), 'utf-8');
const packageCount = sections.reduce(
  (total, section) => total + section.packages.length,
  0
);
console.log(`Wrote notices for ${packageCount} packages to ${noticesPath}`);
