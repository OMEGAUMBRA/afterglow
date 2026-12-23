// Code Declutter Agent — detects unused assets, orphaned JS modules, dead CSS, and bloat.
// Run locally: npm run declutter
// Runs online via: .github/workflows/code-declutter.yml

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const listFiles = (dir, exts) => {
  const full = path.join(ROOT, dir);
  if (!fs.existsSync(full)) return [];
  const out = [];
  for (const ent of fs.readdirSync(full, { withFileTypes: true })) {
    const rel = path.posix.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === 'node_modules' || ent.name === '.git' || ent.name === '.bla-hardened') continue;
      out.push(...listFiles(rel, exts));
    } else if (!exts || exts.some((e) => ent.name.endsWith(e))) {
      out.push(rel);
    }
  }
  return out;
};

const codeFiles = ['index.html', '404.html', 'styles.css', ...listFiles('src', ['.js']), ...listFiles('worker', ['.js'])];
const testFiles = [...listFiles('tests', ['.mjs']), ...listFiles('scripts', ['.mjs'])];
const codeCorpus = codeFiles.map(read).join('\n');
const allCorpus = [...codeFiles, ...testFiles, 'sitemap.xml', 'robots.txt'].filter((f) => fs.existsSync(path.join(ROOT, f))).map(read).join('\n');

const hardIssues = [];
const advisories = [];

// 1. Orphaned assets (excluding license/text attribution files)
const assets = listFiles('assets').filter((f) => !f.endsWith('LICENSE.txt'));
const unusedAssets = [];
for (const asset of assets) {
  const base = path.posix.basename(asset);
  if (!allCorpus.includes(base) && !allCorpus.includes(asset)) {
    const bytes = fs.statSync(path.join(ROOT, asset)).size;
    unusedAssets.push({ asset, bytes });
    hardIssues.push(`Unused asset: ${asset} (${(bytes / 1024).toFixed(1)} KB)`);
  }
}

// 2. Orphaned JS modules in src/
const srcModules = listFiles('src', ['.js']);
for (const mod of srcModules) {
  const base = path.posix.basename(mod);
  const refs = [...codeFiles, ...testFiles].filter((f) => f !== mod && read(f).includes(base));
  if (!refs.length) {
    hardIssues.push(`Orphaned module: ${mod} (never referenced)`);
  }
}

// 3. Dead CSS classes and @keyframes (respecting dynamic prefixes)
const cssRaw = read('styles.css');
const css = cssRaw.replace(/\/\*[\s\S]*?\*\//g, '');
const htmlJs = ['index.html', '404.html', ...srcModules].map(read).join('\n');
const DYNAMIC_SUFFIX_OK = (cls) => {
  if (htmlJs.includes(cls)) return true;
  if (/^(ag-toast|rhythm|vc-stk|as)-/.test(cls)) return true;
  if (cls.endsWith('-fallback') && htmlJs.includes('"-fallback"') || htmlJs.includes('-fallback')) {
    const stem = cls.replace(/-fallback$/, '');
    if (htmlJs.includes(stem)) return true;
  }
  const m = cls.match(/^([a-z-]+-)\d+$/);
  return Boolean(m && htmlJs.includes(m[1]));
};

const cssClasses = [...new Set([...css.matchAll(/\.([a-zA-Z_-][a-zA-Z0-9_-]*)/g)].map((m) => m[1]))]
  .filter((c) => !/^\d/.test(c));
const deadClasses = cssClasses.filter((c) => !DYNAMIC_SUFFIX_OK(c));
for (const c of deadClasses) advisories.push(`Possibly unused CSS class: .${c}`);

const keyframes = [...new Set([...css.matchAll(/@keyframes\s+([a-zA-Z0-9_-]+)/g)].map((m) => m[1]))];
const deadKeyframes = keyframes.filter((k) => {
  const hits = (css.match(new RegExp(`(?<![\\w-])${k}(?![\\w-])`, 'g')) || []).length;
  return hits <= 1 && !htmlJs.includes(k);
});
for (const k of deadKeyframes) hardIssues.push(`Unused @keyframes: ${k}`);

// 4. Large file advisories
for (const f of [...assets, ...srcModules, 'styles.css']) {
  const bytes = fs.statSync(path.join(ROOT, f)).size;
  if (f.startsWith('assets/') && bytes > 250 * 1024) {
    advisories.push(`Heavy image asset: ${f} (${(bytes / 1024).toFixed(0)} KB) — consider re-encoding/resizing`);
  }
  if (!f.startsWith('assets/') && bytes > 150 * 1024) {
    advisories.push(`Large code file: ${f} (${(bytes / 1024).toFixed(0)} KB) — candidate to split`);
  }
}

// 5. Unused exports (informational, since internal helpers may be exported for tests)
for (const mod of srcModules) {
  const txt = read(mod);
  const exportsFound = new Set();
  for (const m of txt.matchAll(/export\s+(?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z0-9_$]+)/g)) {
    exportsFound.add(m[1]);
  }
  for (const name of exportsFound) {
    const usedElsewhere = [...codeFiles, ...testFiles].some(
      (f) => f !== mod && new RegExp(`\\b${name}\\b`).test(read(f)),
    );
    if (!usedElsewhere) advisories.push(`Unimported export (internal-only?): ${mod} -> ${name}`);
  }
}

const unusedBytes = unusedAssets.reduce((sum, x) => sum + x.bytes, 0);
const lines = [
  '## Code Declutter Report',
  `- Assets checked: ${assets.length} (${unusedAssets.length} unused, ${(unusedBytes / 1024).toFixed(1)} KB reclaimable)`,
  `- JS modules checked: ${srcModules.length}`,
  `- CSS classes: ${cssClasses.length} (${deadClasses.length} advisory) · @keyframes: ${keyframes.length} (${deadKeyframes.length} unused)`,
  `- Hard dead-code issues: ${hardIssues.length}`,
  `- Advisories: ${advisories.length}`,
];
if (hardIssues.length) lines.push('', '### Dead Code / Unused Files', ...hardIssues.map((i) => `- [DEAD] ${i}`));
if (advisories.length) lines.push('', '### Optimization Advisories', ...advisories.map((a) => `- [INFO] ${a}`));
if (!hardIssues.length) lines.push('', 'Zero orphaned assets, orphaned modules, or dead keyframes found.');

const report = lines.join('\n') + '\n';
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
}
if (hardIssues.length) process.exit(1);
