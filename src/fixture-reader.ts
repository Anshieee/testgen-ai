import * as fs from 'fs';
import * as path from 'path';

/**
 * Reads the harness fixture file so the synthesizer knows which variants
 * exist for a component and which props each variant sets. Choosing the
 * right setup (a variant that sets maxSize for a "file too large" criterion,
 * the 'last' variant for "Next is disabled on the last page") depends on it.
 *
 * The file is TSX, so it is parsed textually rather than imported.
 */

/** A prop value: a literal ('16', "'bottom'", 'true'), 'spy', or 'expr'. */
export interface VariantInfo {
  name: string;
  props: Record<string, string>;
}

export interface ComponentFixtures {
  variants: VariantInfo[];
  /** Callbacks the harness handles like a parent component would. */
  controlled: string[];
}

function skip(src: string, i: number): number {
  const open = src[i];
  if (open === '"' || open === "'" || open === '`') {
    let j = i + 1;
    while (j < src.length && src[j] !== open) {
      if (src[j] === '\\') j++;
      j++;
    }
    return j + 1;
  }
  const close = open === '{' ? '}' : open === '(' ? ')' : ']';
  let depth = 0;
  for (let j = i; j < src.length; j++) {
    const c = src[j];
    if (c === '"' || c === "'" || c === '`') {
      j = skip(src, j) - 1;
      continue;
    }
    if ('{(['.includes(c)) depth++;
    else if ('})]'.includes(c)) {
      depth--;
      if (depth === 0 && c === close) return j + 1;
    }
  }
  return src.length;
}

/** Split the body of an object literal into [key, valueText] pairs. */
function entries(body: string): [string, string][] {
  const out: [string, string][] = [];
  let i = 0;
  while (i < body.length) {
    // Skip separators and comments between entries.
    const gap = body.slice(i).match(/^(?:[\s,]+|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*/);
    if (gap) i += gap[0].length;
    const m = body.slice(i).match(/^([A-Za-z_$][\w$]*|'[^']*'|"[^"]*")\s*:\s*/);
    if (!m) break;
    const key = m[1].replace(/^['"]|['"]$/g, '');
    i += m[0].length;
    const start = i;
    while (i < body.length && body[i] !== ',') {
      if ('"\'`{(['.includes(body[i])) {
        i = skip(body, i);
        continue;
      }
      if (body[i] === '<') {
        // JSX value: jump past the matching close tag of the outer element.
        const tag = body.slice(i + 1).match(/^[\w.]*/)![0];
        const close = tag ? body.indexOf(`</${tag}>`, i) : -1;
        i = close === -1 ? body.indexOf('/>', i) + 2 : close + tag.length + 3;
        continue;
      }
      i++;
    }
    out.push([key, body.slice(start, i).trim()]);
  }
  return out;
}

function objectBody(text: string): string | null {
  const at = text.indexOf('{');
  if (at === -1) return null;
  return text.slice(at + 1, skip(text, at) - 1);
}

function classify(value: string): string {
  if (/^spy\(/.test(value)) return 'spy';
  if (/^(['"]).*\1$/.test(value) || /^-?\d+(\.\d+)?$/.test(value) || /^(true|false)$/.test(value)) {
    return value;
  }
  return 'expr';
}

function namedObject(src: string, exportName: string): string | null {
  const m = src.match(new RegExp(`export const ${exportName}\\b[^=]*=\\s*`));
  if (!m || m.index === undefined) return null;
  return objectBody(src.slice(m.index + m[0].length));
}

let cache: { file: string; data: Record<string, ComponentFixtures> } | null = null;

/** Forget parsed fixtures, e.g. after a generated entry was appended. */
export function clearFixtureCache(): void {
  cache = null;
}

export function readFixtures(
  file = process.env.TESTGEN_FIXTURES ?? path.resolve('harness/fixtures.tsx')
): Record<string, ComponentFixtures> {
  if (cache && cache.file === file) return cache.data;
  const data: Record<string, ComponentFixtures> = {};
  if (!fs.existsSync(file)) {
    cache = { file, data };
    return data;
  }
  const src = fs.readFileSync(file, 'utf-8');

  const fixtures = namedObject(src, 'fixtures');
  for (const [component, variantsText] of entries(fixtures ?? '')) {
    const variants: VariantInfo[] = [];
    for (const [variant, fixtureText] of entries(objectBody(variantsText) ?? '')) {
      const fixture = entries(objectBody(fixtureText) ?? '');
      const propsText = fixture.find(([k]) => k === 'props')?.[1] ?? '{}';
      const props: Record<string, string> = {};
      for (const [k, v] of entries(objectBody(propsText) ?? '')) props[k] = classify(v);
      variants.push({ name: variant, props });
    }
    data[component] = { variants, controlled: [] };
  }

  const controlled = namedObject(src, 'controlled');
  for (const [component, cbText] of entries(controlled ?? '')) {
    if (!data[component]) data[component] = { variants: [], controlled: [] };
    data[component].controlled = entries(objectBody(cbText) ?? '').map(([k]) => k);
  }

  cache = { file, data };
  return data;
}
