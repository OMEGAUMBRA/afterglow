// Security Guardian Agent — zero-dependency static security & hardening audit for Afterglow.
// Run locally: npm run security
// Runs online via: .github/workflows/security-guardian.yml

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const errors = [];
const warnings = [];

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

// 1. HTML CSP, Referrer-Policy, SRI, and no inline JS/event handlers
for (const htmlFile of ['index.html', '404.html']) {
  const html = read(htmlFile);
  if (!/http-equiv=["']Content-Security-Policy["']/i.test(html)) {
    errors.push(`${htmlFile}: missing Content-Security-Policy <meta> tag`);
  } else {
    const cspMatch = html.match(/http-equiv=["']Content-Security-Policy["'][^>]*content="([^"]+)"/i);
    const csp = cspMatch ? cspMatch[1] : '';
    if (!/base-uri\s+'(self|none)'/.test(csp)) errors.push(`${htmlFile}: CSP missing base-uri restriction`);
    if (!/form-action\s+'(self|none)'/.test(csp)) errors.push(`${htmlFile}: CSP missing form-action restriction`);
    if (/script-src[^;]*'unsafe-inline'/.test(csp)) errors.push(`${htmlFile}: CSP script-src allows 'unsafe-inline'`);
    if (/connect-src[^;]*\shttps:;/.test(csp) || /connect-src[^;]*\s\*/.test(csp)) {
      errors.push(`${htmlFile}: CSP connect-src is overly broad (* or blanket https:)`);
    }
  }
  if (!/name=["']referrer["'][^>]*content=["']no-referrer["']/i.test(html)) {
    errors.push(`${htmlFile}: missing <meta name="referrer" content="no-referrer">`);
  }
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = m[1];
    const body = m[2].trim();
    const isJsonLd = /type=["']application\/ld\+json["']/i.test(attrs);
    const srcMatch = attrs.match(/\bsrc=["']([^"']+)["']/i);
    if (srcMatch && /^https?:\/\//i.test(srcMatch[1])) {
      if (!/\bintegrity=["']sha(256|384|512)-[^"']+["']/i.test(attrs)) {
        errors.push(`${htmlFile}: external script lacks SRI integrity hash: ${srcMatch[1]}`);
      }
      if (!/\bcrossorigin=["']anonymous["']/i.test(attrs)) {
        errors.push(`${htmlFile}: external script lacks crossorigin="anonymous": ${srcMatch[1]}`);
      }
    } else if (!srcMatch && body && !isJsonLd) {
      errors.push(`${htmlFile}: inline executable <script> found (breaks strict CSP)`);
    }
  }
  if (/\son(click|load|error|change|submit|input|focus|blur|mouse\w+|key\w+)\s*=/i.test(html)) {
    errors.push(`${htmlFile}: inline DOM event handler attribute found`);
  }
}

// 2. JS/MJS static sink & secret scan
const codeFiles = [...listFiles('src', ['.js']), ...listFiles('worker', ['.js'])];
const SECRET_PATTERNS = [
  { name: 'Google API key', re: /AIza[0-9A-Za-z\-_]{35}/ },
  { name: 'GitHub PAT', re: /gh[pousr]_[A-Za-z0-9_]{36,}/ },
  { name: 'OpenAI/Groq-style key', re: /\bsk-[A-Za-z0-9\-_]{24,}\b/ },
  { name: 'Private key block', re: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { name: 'AWS access key', re: /AKIA[0-9A-Z]{16}/ },
];

for (const file of codeFiles) {
  const src = read(file);
  if (/\beval\s*\(/.test(src)) errors.push(`${file}: forbidden eval() call`);
  if (/\bnew\s+Function\s*\(/.test(src)) errors.push(`${file}: forbidden new Function() call`);
  if (/\bdocument\.write\s*\(/.test(src)) errors.push(`${file}: forbidden document.write() call`);
  if (/javascript:\s*/i.test(src)) errors.push(`${file}: suspicious javascript: URI`);
  if (/\son(error|load|click)\s*=\s*["'][^"']+["']/i.test(src)) {
    warnings.push(`${file}: inline HTML event handler in template string`);
  }
  for (const m of src.matchAll(/target=["']_blank["'][^>]{0,120}/gi)) {
    if (!/rel=["'][^"']*noopener[^"']*["']/i.test(m[0])) {
      errors.push(`${file}: target="_blank" without rel="noopener"`);
    }
  }
  for (const sp of SECRET_PATTERNS) {
    if (sp.re.test(src)) errors.push(`${file}: potential hardcoded secret (${sp.name})`);
  }
}

// Scan all repo text files (excluding node_modules/.git) for leaked secrets
for (const file of listFiles('.', ['.md', '.json', '.toml', '.yml', '.yaml', '.txt', '.html', '.css', '.js', '.mjs'])) {
  if (file.startsWith('scripts/security-audit.mjs')) continue;
  const src = read(file);
  for (const sp of SECRET_PATTERNS) {
    if (sp.re.test(src)) errors.push(`${file}: potential hardcoded secret (${sp.name})`);
  }
}

// 3. Critical app hardening invariants
const wrangler = read('worker/wrangler.toml');
if (/ALLOWED_ORIGINS\s*=\s*["']\*["']/.test(wrangler)) {
  errors.push('worker/wrangler.toml: ALLOWED_ORIGINS must not be "*" in production');
}
const worker = read('worker/worker.js');
for (const hdr of ['X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy', 'Cache-Control']) {
  if (!worker.includes(hdr)) errors.push(`worker/worker.js: missing security header ${hdr}`);
}
if (!worker.includes('MAX_BODY_BYTES')) errors.push('worker/worker.js: missing request body size limit');

const parser = read('src/parser.js');
if (!parser.includes('MAX_ZIP_ENTRIES') || !parser.includes('MAX_ZIP_UNCOMPRESSED_BYTES')) {
  errors.push('src/parser.js: missing zip-bomb limits');
}
const storage = read('src/storage.js');
if (!storage.includes('escHtml(')) errors.push('src/storage.js: exportPortableHtml missing HTML escaping');
const aiEngine = read('src/ai-engine.js');
if (!aiEngine.includes('validateWorkerUrl')) errors.push('src/ai-engine.js: missing validateWorkerUrl guard');

const reportLines = [
  '## Security Guardian Report',
  `- Files checked: ${codeFiles.length + 2} code/HTML files + secret scan across repo`,
  `- Errors: ${errors.length}`,
  `- Warnings: ${warnings.length}`,
];
if (errors.length) {
  reportLines.push('', '### Failures', ...errors.map((e) => `- [FAIL] ${e}`));
}
if (warnings.length) {
  reportLines.push('', '### Warnings', ...warnings.map((w) => `- [WARN] ${w}`));
}
if (!errors.length && !warnings.length) {
  reportLines.push('', 'All security checks passed.');
}
const report = reportLines.join('\n') + '\n';
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
}
if (errors.length) process.exit(1);
