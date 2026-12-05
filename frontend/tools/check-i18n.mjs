// Fails the build when a translated screen contains text that is not translated, when a key
// does not exist, or when French and Arabic do not use the same {placeholders}.
// Screens join DONE as they are translated. "i18n-ignore" on a line skips it.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = fileURLToPath(new URL('../src/app/', import.meta.url));
const DONE = [
  'views/beneficiaire', 'views/donateur', 'views/user', 'views/messages', 'views/notifications',
  'layouts/forgot-password', 'layouts/reset-password', 'layouts/verify-email', 'layouts/register', 'layouts/login',
  'layouts/app-shell', 'app.component', '_shared', '_helpers'
];
const problems = [];

const files = p => statSync(p).isDirectory() ? readdirSync(p).flatMap(f => files(join(p, f))) : [p];
const WORD = /[A-Za-zÀ-ÿ]{3,}/;
// What a person reads: an accent, or several words. Identifiers and CSS classes are neither.
const looksFrench = s => /[àâçéèêëîïôûùœÀÉÈ]/.test(s) || /^[A-ZÀ-Ý][a-zà-ÿ']+([ ,.…!?]|$)/.test(s.trim());

// ── Dictionaries ────────────────────────────────────────────────────────────
function load(lang) {
  const read = f => readFileSync(join(app, '_i18n', f), 'utf8');
  const body = (src, name) => src.slice(src.indexOf('{', src.indexOf('export const ' + name)), src.lastIndexOf('}') + 1);
  const U = lang.toUpperCase();
  const part = Function(`return (${body(read(`app.${lang}.ts`), 'APP_' + U)})`)();
  return Function('APP_' + U, `return (${body(read(`${lang}.ts`), U)})`)(part);
}
const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => typeof v === 'string' ? [[p + k, v]] : flat(v, p + k + '.'));
const fr = new Map(flat(load('fr'))), ar = new Map(flat(load('ar')));
for (const [k, v] of fr) {
  if (!ar.has(k)) { problems.push(`${k}: missing in Arabic`); continue; }
  const holes = s => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort().join();
  // "one" forms may spell the number out.
  if (!k.endsWith('.one') && holes(v) !== holes(ar.get(k))) problems.push(`${k}: French and Arabic use different {placeholders}`);
}
for (const k of ar.keys()) if (!fr.has(k)) problems.push(`${k}: missing in French`);

// ── Screens ─────────────────────────────────────────────────────────────────
/**
 * Removes Angular block syntax (@if (...) {, } @else {, @for (...; track x) {, @switch, @case,
 * @let x = ...;) so its expressions are not taken for text. Strings inside the conditions are
 * still checked, like any other expression.
 */
function stripBlocks(file, html) {
  let out = '';
  let i = 0;
  const head = /@(?:else\s+if|if|for|switch|case|defer|default|else|empty|placeholder|loading|error|let)\b/y;
  while (i < html.length) {
    head.lastIndex = i;
    const m = html[i] === '@' ? head.exec(html) : null;
    if (!m) { out += html[i++]; continue; }
    let j = i + m[0].length;
    while (/\s/.test(html[j] ?? '')) j++;
    if (m[0] === '@let') {                       // @let name = expression;
      const end = html.indexOf(';', j);
      checkExpression(file, html.slice(j, end));
      i = end + 1;
      continue;
    }
    if (html[j] === '(') {                       // balanced (...) condition
      let depth = 0, k = j;
      for (; k < html.length; k++) {
        if (html[k] === '(') depth++;
        else if (html[k] === ')' && --depth === 0) break;
      }
      checkExpression(file, html.slice(j + 1, k));
      j = k + 1;
      while (/\s/.test(html[j] ?? '')) j++;
    }
    if (html[j] === '{') j++;
    out += '\n';
    i = j;
  }
  return out.replace(/^\s*\}\s*$/gm, '');
}

function checkExpression(file, expr) {
  for (const s of expr.matchAll(/'((?:\\'|[^'])*)'/g)) if (looksFrench(s[1])) problems.push(`${file}: '${s[1]}'`);
}

function checkTemplate(file, html) {
  html = html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '');
  html = stripBlocks(file, html);
  for (const m of html.matchAll(/\s(?:placeholder|title|aria-label|alt)="([^"]*)"/g)) {
    if (WORD.test(m[1].replaceAll('EduDon', ''))) problems.push(`${file}: ${m[0].trim()}`);
  }
  for (const m of html.matchAll(/\[(?:attr\.)?(?:placeholder|title|aria-label|alt)\]="([^"]*)"|\{\{([\s\S]*?)\}\}/g)) {
    for (const s of (m[1] ?? m[2]).matchAll(/'((?:\\'|[^'])*)'/g)) if (looksFrench(s[1])) problems.push(`${file}: '${s[1]}'`);
  }
  const text = html.replace(/\{\{[\s\S]*?\}\}/g, ' ').replace(/<(?:"[^"]*"|'[^']*'|[^>"'])*>/g, '\n');
  for (const line of text.split('\n')) if (WORD.test(line.replaceAll('EduDon', ''))) problems.push(`${file}: ${line.trim()}`);
}

function checkCode(file, src) {
  const inline = src.match(/template: `([\s\S]*?)`/);
  if (inline) checkTemplate(file, inline[1]);
  src = src.replace(/template: `[\s\S]*?`/, '').replace(/styles: \[`[\s\S]*?`\]/, '').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const line of src.split('\n')) {
    if (line.includes('i18n-ignore') || /^\s*(import|\/\/)|console\./.test(line)) continue;
    const code = line.replace(/\s\/\/.*$/, '');
    for (const m of code.matchAll(/(['"`])((?:\\.|(?!\1).)*)\1/g)) {
      if (m[2].includes(' ') && looksFrench(m[2])) problems.push(`${file}: ${m[0]}`);
    }
  }
}

const all = files(app).map(f => f.replaceAll('\\', '/'));
for (const f of all) {
  if (f.endsWith('.spec.ts') || f.includes('/_i18n/')) continue;
  const name = f.slice(f.indexOf('/src/app/') + 9);
  if (!/\.(html|ts)$/.test(f)) continue;
  const src = readFileSync(f, 'utf8');
  for (const m of src.matchAll(/'([a-zA-Z]+\.[\w.]+)'\s*\|\s*t\b|\btr\('([\w.]+)'|i18n\.t\('([\w.]+)'/g)) {
    const key = m[1] ?? m[2] ?? m[3];
    if (!key.endsWith('.') && !fr.has(key)) problems.push(`${name}: key '${key}' does not exist`);
  }
  if (!DONE.some(d => name.startsWith(d)) || ['_helpers/regions.ts', '_helpers/auth.interceptor.ts'].includes(name)) continue;
  if (f.endsWith('.html')) checkTemplate(name, src); else checkCode(name, src);
}

if (problems.length) {
  console.error(`\nUntranslated texts (${problems.length}):\n` + problems.map(p => '  ' + p).join('\n') + '\n');
  process.exit(1);
}
console.log(`i18n check: ${fr.size} texts, French and Arabic complete.`);
