import * as fs from 'fs';
import * as path from 'path';
import { ComponentAnalysis, PropDefinition } from './types';
import { clearFixtureCache } from './fixture-reader';

/**
 * Zero-config harness fixtures, derived from a component's prop types.
 *
 *   default      required props with sample values; every callback recorded
 *   <prop>       one variant per optional boolean prop, set to true
 *                (disabled, readOnly, checked, isOpen, ...)
 *   <prop>       one variant per optional number/string prop that has a
 *                sensible non-default sample (value: 3, max: 7, ...)
 *
 * Variants are named after the prop, so criteria such as "when disabled" or
 * "a read-only Rating" select them the same way hand-written ones are.
 * Every variant records every callback, so "does not call onX" assertions
 * can always fail.
 */

export interface GeneratedFixture {
  component: string;
  /** TSX source for one entry of `export const fixtures = { ... }`. */
  entry: string;
  /** Top-level const declarations the entry refers to (sample arrays). */
  helpers: string[];
  variants: string[];
}

const isCallback = (p: PropDefinition) => /^on[A-Z]/.test(p.name) || /=>/.test(p.type);

function titleCase(name: string): string {
  return name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
}

/** Literals of a union type alias declared in the file: type Severity = 'info' | 'error'. */
function typeAliasLiterals(source: string, type: string): string[] {
  if (!/^\w+$/.test(type)) return [];
  const decl = source.match(new RegExp(`type\\s+${type}\\s*=\\s*([^;\\n]+)`));
  return decl ? stringLiterals(decl[1]) : [];
}

function stringLiterals(type: string): string[] {
  return [...type.matchAll(/'([^']*)'|"([^"]*)"/g)].map(m => m[1] ?? m[2]);
}

function sampleString(name: string, type: string): string {
  const lits = stringLiterals(type);
  if (lits.length) return `'${lits[0]}'`;
  const n = name.toLowerCase();
  if (/email/.test(n)) return `'user@example.com'`;
  if (/url|href|src|link/.test(n)) return `'https://example.com'`;
  if (/(^|[^a-z])id$|Id$/.test(name)) return `'item-1'`;
  if (/placeholder/.test(n)) return `'Type here'`;
  return `'${titleCase(name)} text'`;
}

function sampleNumber(name: string, optional: boolean): string | null {
  const n = name.toLowerCase();
  if (/max|total|count|pages|limit|size|length/.test(n)) return optional ? '7' : '5';
  if (/min/.test(n)) return '0';
  if (/delay|timeout|duration|ms$/.test(n)) return '0';
  if (/value|current|page|index|step|rating|selected/.test(n)) return optional ? '3' : '1';
  return optional ? null : '1';
}

/** Fields of `interface Name { ... }` declared in the component file. */
function interfaceFields(source: string, name: string): PropDefinition[] | null {
  const m = source.match(new RegExp(`(?:interface\\s+${name}\\s*\\{|type\\s+${name}\\s*=\\s*\\{)`));
  if (!m || m.index === undefined) return null;
  const open = source.indexOf('{', m.index);
  let depth = 0;
  let end = open;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth === 0) {
      end = i;
      break;
    }
  }
  const body = source.slice(open + 1, end);
  const out: PropDefinition[] = [];
  for (const line of body.split(/[;\n]/)) {
    const f = line.trim().match(/^(\w+)\s*(\?)?\s*:\s*(.+)$/);
    if (f) out.push({ name: f[1], optional: f[2] === '?', type: f[3].trim() });
  }
  return out;
}

const SAMPLE_WORDS = ['Alpha', 'Bravo', 'Charlie'];

function sampleItems(source: string, itemType: string, propName: string): string | null {
  const t = itemType.trim();
  if (t === 'string') return `[${SAMPLE_WORDS.map(w => `'${w}'`).join(', ')}]`;
  if (t === 'number') return '[1, 2, 3]';
  const fields = interfaceFields(source, t);
  if (!fields) return null;
  const items: string[] = [];
  for (let i = 0; i < 3; i++) {
    const parts: string[] = [];
    for (const f of fields) {
      if (f.optional) continue;
      const lits = stringLiterals(f.type);
      let v: string | null;
      if (f.name === 'id') v = `'${propName.slice(0, 1)}${i + 1}'`;
      else if (lits.length) v = `'${lits[i % lits.length]}'`;
      else if (/^string$/.test(f.type)) v = `'${SAMPLE_WORDS[i]} ${f.name}'`;
      else if (/^number$/.test(f.type)) v = String(i + 1);
      else if (/^boolean$/.test(f.type)) v = 'false';
      else if (/ReactNode|JSX\.Element/.test(f.type)) v = `<p>${SAMPLE_WORDS[i]} ${f.name}</p>`;
      else if (isCallback(f)) v = '() => {}';
      else v = null;
      if (v === null) return null;
      parts.push(`${f.name}: ${v}`);
    }
    items.push(`{ ${parts.join(', ')} }`);
  }
  return `[\n  ${items.join(',\n  ')}\n]`;
}

export function generateFixture(a: ComponentAnalysis): GeneratedFixture {
  const helpers: string[] = [];
  const base: string[] = [];
  const extra: { name: string; prop: string; value: string }[] = [];

  for (const p of a.props) {
    const t = p.type.replace(/\s+/g, ' ').trim();
    if (isCallback(p)) {
      base.push(`${p.name}: spy('${p.name}')`);
      continue;
    }
    if (/^boolean$/.test(t)) {
      if (!p.optional) base.push(`${p.name}: false`);
      else extra.push({ name: p.name.toLowerCase(), prop: p.name, value: 'true' });
      continue;
    }
    if (/^number$/.test(t)) {
      const v = sampleNumber(p.name, p.optional);
      if (!p.optional) base.push(`${p.name}: ${v ?? '1'}`);
      else if (v !== null) extra.push({ name: p.name.toLowerCase(), prop: p.name, value: v });
      continue;
    }
    const lits = stringLiterals(t) .length ? stringLiterals(t) : typeAliasLiterals(a.source, t);
    const isLiteralUnion = lits.length > 0 && t.replace(/'[^']*'|"[^"]*"/g, '').replace(/[|\s]/g, '') === '';
    if (/^string$/.test(t) || isLiteralUnion || lits.length > 1) {
      if (!p.optional) base.push(`${p.name}: ${lits.length ? `'${lits[0]}'` : sampleString(p.name, t)}`);
      else if (lits.length > 1) {
        // One variant per value; the component's default covers the first.
        for (const l of lits.slice(1)) extra.push({ name: l.replace(/\W+/g, '_'), prop: p.name, value: `'${l}'` });
      } else if (!lits.length && /label|title|text|placeholder|name|heading|caption|description/i.test(p.name)) {
        // Shown by default, plus a variant without it for "when no title is provided".
        base.push(`${p.name}: ${sampleString(p.name, t)}`);
        extra.push({ name: `no${p.name.charAt(0).toUpperCase()}${p.name.slice(1)}`, prop: p.name, value: '' });
      }
      continue;
    }
    if (/ReactNode|JSX\.Element|ReactElement/.test(t)) {
      if (!p.optional || p.name === 'children') base.push(`${p.name}: <span>${titleCase(p.name)} content</span>`);
      continue;
    }
    const arr = t.match(/^(?:Array<(.+)>|(.+)\[\])$/);
    if (arr) {
      const items = sampleItems(a.source, arr[1] ?? arr[2], p.name);
      if (items) {
        const helper = `${a.name.charAt(0).toLowerCase()}${a.name.slice(1)}${p.name.charAt(0).toUpperCase()}${p.name.slice(1)}`;
        helpers.push(`const ${helper} = ${items};`);
        base.push(`${p.name}: ${helper}`);
        extra.push({ name: 'empty', prop: p.name, value: '[]' });
      }
      continue;
    }
  }

  const variants: [string, string[]][] = [['default', base]];
  const seen = new Set(['default']);
  for (const e of extra) {
    if (seen.has(e.name)) continue;
    seen.add(e.name);
    const rest = base.filter(b => !b.startsWith(`${e.prop}:`));
    variants.push([e.name, e.value === '' ? rest : [...rest, `${e.prop}: ${e.value}`]]);
  }

  const entry = [
    `  ${a.name}: {`,
    variants.map(([name, props]) => `    ${name}: { props: { ${props.join(', ')} } }`).join(',\n'),
    `  }`
  ].join('\n');
  return { component: a.name, entry, helpers, variants: variants.map(v => v[0]) };
}

/**
 * Add a generated entry to the harness fixtures file unless the component
 * already has one. Hand-written fixtures always win.
 */
export function ensureFixture(
  a: ComponentAnalysis,
  file = process.env.TESTGEN_FIXTURES ?? path.resolve('harness/fixtures.tsx')
): { added: boolean; variants: string[] } {
  const src = fs.readFileSync(file, 'utf-8');
  const decl = src.match(/export const fixtures\b[^=]*=\s*\{/);
  if (!decl || decl.index === undefined) throw new Error(`no "export const fixtures" in ${file}`);
  const bodyStart = decl.index + decl[0].length;
  if (new RegExp(`^\\s{2}${a.name}\\s*:`, 'm').test(src.slice(bodyStart))) return { added: false, variants: [] };

  // Closing brace of the fixtures object.
  let depth = 1;
  let close = -1;
  for (let i = bodyStart; i < src.length; i++) {
    const c = src[i];
    if (c === '{') depth++;
    else if (c === '}' && --depth === 0) {
      close = i;
      break;
    }
  }
  if (close === -1) throw new Error(`unbalanced fixtures object in ${file}`);

  const g = generateFixture(a);
  const head = src.slice(0, decl.index);
  const objectText = src.slice(decl.index, close).replace(/\s*$/, '');
  const sep = objectText.endsWith('{') ? '\n' : ',\n';
  const helperBlock = g.helpers.length
    ? `// Generated by testgen-ai from ${a.name}.tsx prop types.\n${g.helpers.join('\n')}\n\n`
    : '';
  const out =
    head +
    helperBlock +
    objectText +
    `${sep}  // Generated by testgen-ai from ${a.name}.tsx prop types; edit freely.\n${g.entry}\n` +
    src.slice(close);
  fs.writeFileSync(file, out);
  clearFixtureCache();
  return { added: true, variants: g.variants };
}
