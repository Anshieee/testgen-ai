import { TestIdDefinition } from './types';

/**
 * Structural facts about a component's rendered JSX, recovered by a small
 * purpose-built scanner (no Babel dependency).
 *
 * The test synthesizer relies on these facts instead of guessing from names:
 *   - which element actually fires which callback prop (tracing through
 *     handleX functions, so onClick={() => handleToggle(id)} -> onItemToggle)
 *   - which elements only exist behind a condition on component state
 *     ({isOpen && (...)}) and which element's event flips that state
 *   - which text an element renders from which prop ({title}, {item.label})
 *   - which CSS classes are applied conditionally, and on what condition
 */

export interface EventInfo {
  /** Raw handler expression, e.g. "() => handleToggle(item.id)". */
  expr: string;
  /** State setters reached, directly or via handleX functions. */
  setters: string[];
  /** Callback props reached, directly or via handleX functions. */
  callbacks: string[];
  stopsPropagation: boolean;
}

export interface ClassLiteral {
  cls: string;
  /** Condition under which the class is applied. */
  cond: string;
}

export interface JsxElement {
  id: number;
  tag: string;
  attrs: Record<string, string>;
  testId: TestIdDefinition | null;
  parent: number | null;
  events: Record<string, EventInfo>;
  /** Literal text in this element and its descendants. */
  text: string[];
  /** {expr} interpolations in this element and its descendants. */
  interpolations: string[];
  /** Interpolations that are this element's own children (not descendants'). */
  ownInterpolations: string[];
  ownText: string[];
  classLiterals: ClassLiteral[];
  /** className template parts like `button-${variant}`. */
  classFromExpr: { prefix: string; expr: string }[];
  /** Conditions of enclosing {cond && (...)} / ternary branches. */
  conditions: string[];
  /** Nearest enclosing {source.map((item) => ...)}; `length` for Array.from({ length }). */
  map: { source: string; item: string; length?: string } | null;
}

export interface JsxFacts {
  elements: JsxElement[];
  /** state variable name -> setter name */
  setters: Record<string, string>;
  /** Setters invoked by a document-level click/mousedown listener. */
  outsideClickSetters: string[];
  /** Condition under which the whole component renders nothing. */
  earlyReturnNull: string | null;
  /** Literal values assigned to destructured props, e.g. variant = 'primary'. */
  propDefaults: Record<string, string>;
  /** Local names of renamed props: { initialChecked: 'checked' }. */
  propAliases: Record<string, string>;
}

// ---------------------------------------------------------------------------
// low-level scanning helpers
// ---------------------------------------------------------------------------

/** Index just past the construct that starts at `start` ('{', '(', quote, backtick). */
function skipBalanced(src: string, start: number): number {
  const open = src[start];
  if (open === '"' || open === "'") {
    let i = start + 1;
    while (i < src.length && src[i] !== open) {
      if (src[i] === '\\') i++;
      i++;
    }
    return i + 1;
  }
  if (open === '`') {
    let i = start + 1;
    while (i < src.length && src[i] !== '`') {
      if (src[i] === '\\') i++;
      else if (src[i] === '$' && src[i + 1] === '{') {
        i = skipBalanced(src, i + 1);
        continue;
      }
      i++;
    }
    return i + 1;
  }
  const close = open === '{' ? '}' : open === '(' ? ')' : ']';
  let depth = 0;
  let i = start;
  while (i < src.length) {
    const c = src[i];
    if (c === '"' || c === "'" || c === '`') {
      i = skipBalanced(src, i);
      continue;
    }
    if (c === '{' || c === '(' || c === '[') depth++;
    else if (c === '}' || c === ')' || c === ']') {
      depth--;
      if (depth === 0 && c === close) return i + 1;
    }
    i++;
  }
  return src.length;
}

/** Top-level position of `ch` inside expression text, or -1. */
function topLevelIndex(expr: string, ch: string): number {
  let i = 0;
  while (i < expr.length) {
    const c = expr[i];
    if (c === '"' || c === "'" || c === '`' || c === '{' || c === '(' || c === '[') {
      i = skipBalanced(expr, i);
      continue;
    }
    if (c === ch && !(ch === '?' && (expr[i + 1] === '.' || expr[i + 1] === '?'))) return i;
    i++;
  }
  return -1;
}

function isTagStart(src: string, i: number): boolean {
  return src[i] === '<' && /[A-Za-z>]/.test(src[i + 1] ?? '');
}

function parseAttrs(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  let i = 0;
  while (i < raw.length) {
    while (i < raw.length && /\s/.test(raw[i])) i++;
    const m = raw.slice(i).match(/^([A-Za-z_][\w:-]*)/);
    if (!m) {
      i++;
      continue;
    }
    const name = m[1];
    i += name.length;
    while (i < raw.length && /\s/.test(raw[i])) i++;
    if (raw[i] !== '=') {
      attrs[name] = 'true';
      continue;
    }
    i++;
    while (i < raw.length && /\s/.test(raw[i])) i++;
    const end = skipBalanced(raw, i);
    attrs[name] = raw.slice(i, end);
    i = end;
  }
  return attrs;
}

/** Strip the outer quotes or braces from an attribute value. */
export function attrInner(value: string | undefined): string {
  if (!value) return '';
  if (/^["'`]/.test(value)) return value.slice(1, -1);
  if (value.startsWith('{')) return value.slice(1, -1).trim();
  return value;
}

export function isLiteralAttr(value: string | undefined): boolean {
  return !!value && /^["']/.test(value);
}

// ---------------------------------------------------------------------------
// handler tracing
// ---------------------------------------------------------------------------

function extractHandlerBodies(src: string): Record<string, string> {
  const bodies: Record<string, string> = {};
  const re = /const\s+(\w+)\s*=\s*(?:useCallback\(\s*)?(?:async\s*)?\(([^)]*)\)\s*(?::\s*[\w<>\[\]|, ]+)?\s*=>\s*/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    const start = re.lastIndex;
    let end: number;
    if (src[start] === '{' || src[start] === '(') end = skipBalanced(src, start);
    else {
      end = start;
      while (end < src.length && src[end] !== ';' && src[end] !== '\n') end++;
    }
    bodies[m[1]] = src.slice(start, end);
  }
  return bodies;
}

function trace(
  expr: string,
  bodies: Record<string, string>,
  callbackNames: string[],
  seen = new Set<string>()
): { setters: Set<string>; callbacks: Set<string> } {
  const setters = new Set<string>();
  const callbacks = new Set<string>();
  for (const s of expr.match(/\bset[A-Z]\w*/g) ?? []) setters.add(s);
  for (const cb of callbackNames) {
    if (new RegExp(`\\b${cb}\\b`).test(expr)) callbacks.add(cb);
  }
  for (const name of Object.keys(bodies)) {
    if (seen.has(name)) continue;
    if (!new RegExp(`\\b${name}\\b`).test(expr)) continue;
    seen.add(name);
    const inner = trace(bodies[name], bodies, callbackNames, seen);
    inner.setters.forEach(s => setters.add(s));
    inner.callbacks.forEach(c => callbacks.add(c));
  }
  return { setters, callbacks };
}

// ---------------------------------------------------------------------------
// class analysis
// ---------------------------------------------------------------------------

function analyseClassName(raw: string): {
  literals: ClassLiteral[];
  fromExpr: { prefix: string; expr: string }[];
} {
  const literals: ClassLiteral[] = [];
  const fromExpr: { prefix: string; expr: string }[] = [];
  const inner = attrInner(raw);

  // cond ? 'a' : 'b', where either branch may also be undefined, null or ''
  const STR = `'([^']*)'|"([^"]*)"|undefined|null`;
  const ternary = new RegExp(`([^?{}$\`]+?)\\?\\s*(?:${STR})\\s*:\\s*(?:${STR})`, 'g');
  let m;
  while ((m = ternary.exec(inner)) !== null) {
    const cond = m[1].trim();
    const yes = (m[2] ?? m[3] ?? '').trim();
    const no = (m[4] ?? m[5] ?? '').trim();
    if (yes) literals.push({ cls: yes, cond });
    if (no) literals.push({ cls: no, cond: `!(${cond})` });
  }
  // cond && 'a'
  const andRe = /([\w.!]+(?:\s*(?:===|!==|==|!=)\s*[\w.'"]+)?)\s*&&\s*(?:'([^']+)'|"([^"]+)")/g;
  while ((m = andRe.exec(inner)) !== null) {
    literals.push({ cls: (m[2] ?? m[3]).trim(), cond: m[1].trim() });
  }

  const tmpl = /([\w-]*)\$\{\s*([A-Za-z_$][\w$]*(?:\.[\w$]+)?)\s*\}/g;
  while ((m = tmpl.exec(inner)) !== null) {
    fromExpr.push({ prefix: m[1], expr: m[2] });
  }
  return { literals, fromExpr };
}

// ---------------------------------------------------------------------------
// main scanner
// ---------------------------------------------------------------------------

type ElFrame = { kind: 'el'; id: number; tag: string };
type ExprFrame = {
  kind: 'expr';
  end: number;
  cond: string | null;
  elseFrom: number | null;
  map: { source: string; item: string; length?: string } | null;
};
type Frame = ElFrame | ExprFrame;

function findReturnJsx(src: string): { start: number; end: number } | null {
  const re = /return\s*\(\s*</g;
  let best: { start: number; end: number } | null = null;
  let m;
  while ((m = re.exec(src)) !== null) {
    const paren = src.indexOf('(', m.index);
    const end = skipBalanced(src, paren);
    const region = { start: paren + 1, end: end - 1 };
    if (!best || region.end - region.start > best.end - best.start) best = region;
  }
  return best;
}

function testIdFrom(value: string | undefined): TestIdDefinition | null {
  if (!value) return null;
  const raw = attrInner(value);
  if (isLiteralAttr(value)) return { raw, dynamic: false, prefix: raw };
  if (value.startsWith('{`')) {
    const tmpl = raw.slice(1, -1);
    const at = tmpl.indexOf('${');
    if (at === -1) return { raw: tmpl, dynamic: false, prefix: tmpl };
    return { raw: tmpl, dynamic: true, prefix: tmpl.slice(0, at) };
  }
  return { raw, dynamic: true, prefix: '' };
}

export function analyseJsx(src: string, callbackNames: string[]): JsxFacts {
  const bodies = extractHandlerBodies(src);

  const setters: Record<string, string> = {};
  for (const m of src.matchAll(/const\s*\[\s*(\w+)\s*,\s*(set\w+)\s*\]\s*=\s*useState/g)) {
    setters[m[1]] = m[2];
  }

  const outsideClickSetters = new Set<string>();
  for (const m of src.matchAll(
    /document\.addEventListener\(\s*['"](mousedown|click|pointerdown)['"]\s*,\s*(\w+)/g
  )) {
    trace(m[2], bodies, callbackNames).setters.forEach(s => outsideClickSetters.add(s));
  }

  const early = src.match(/if\s*\(([^)]*)\)\s*return\s+null/);

  const propDefaults: Record<string, string> = {};
  const propAliases: Record<string, string> = {};
  const destructure = src.match(/=\s*\(\s*\{([\s\S]*?)\}\s*(?::\s*\w+)?\s*\)\s*=>/);
  if (destructure) {
    // { checked: initialChecked = false } renames the prop locally
    for (const m of destructure[1].matchAll(/(\w+)\s*:\s*(\w+)/g)) propAliases[m[2]] = m[1];
    for (const m of destructure[1].matchAll(/(\w+)\s*=\s*(['"][^'"]*['"]|\d+|true|false)/g)) {
      const value = m[2].replace(/^['"]|['"]$/g, '');
      propDefaults[m[1]] = value;
      if (propAliases[m[1]]) propDefaults[propAliases[m[1]]] = value;
    }
  }

  const facts: JsxFacts = {
    elements: [],
    setters,
    outsideClickSetters: [...outsideClickSetters],
    earlyReturnNull: early ? early[1].trim() : null,
    propDefaults,
    propAliases
  };
  const elements = facts.elements;
  const region = findReturnJsx(src);
  if (!region) return facts;

  const stack: Frame[] = [];
  const openEls = (): ElFrame[] => stack.filter((f): f is ElFrame => f.kind === 'el');
  const inChildren = () => {
    const top = stack[stack.length - 1];
    return !!top && top.kind === 'el';
  };
  const addText = (t: string) => {
    const s = t.replace(/\s+/g, ' ').trim();
    if (!s) return;
    const els = openEls();
    els.forEach(f => elements[f.id].text.push(s));
    if (els.length) elements[els[els.length - 1].id].ownText.push(s);
  };
  const addInterp = (e: string) => {
    const els = openEls();
    els.forEach(f => elements[f.id].interpolations.push(e));
    if (els.length) elements[els[els.length - 1].id].ownInterpolations.push(e);
  };

  let i = region.start;
  let textStart = i;
  while (i < region.end) {
    const top = stack[stack.length - 1];
    if (top && top.kind === 'expr' && i >= top.end) {
      stack.pop();
      i = top.end + 1;
      textStart = i;
      continue;
    }

    const c = src[i];

    // Inside a JS expression (not element children): skip strings so that
    // quoted '<' characters are never taken as tags.
    if (!inChildren() && stack.length && (c === '"' || c === "'" || c === '`')) {
      i = skipBalanced(src, i);
      continue;
    }

    if (isTagStart(src, i) || (c === '<' && src[i + 1] === '/')) {
      if (inChildren()) addText(src.slice(textStart, i));

      if (src[i + 1] === '/') {
        const close = src.indexOf('>', i);
        const name = src.slice(i + 2, close).trim();
        for (let k = stack.length - 1; k >= 0; k--) {
          const f = stack[k];
          if (f.kind === 'el' && f.tag === name) {
            stack.length = k;
            break;
          }
          if (f.kind === 'expr') break;
        }
        i = close + 1;
        textStart = i;
        continue;
      }

      const nameMatch = src.slice(i + 1).match(/^([A-Za-z][\w.]*)?/);
      const tag = nameMatch?.[1] ?? '';
      let j = i + 1 + tag.length;
      const attrStart = j;
      while (j < region.end && src[j] !== '>') {
        if ('"\'`{('.includes(src[j])) {
          j = skipBalanced(src, j);
          continue;
        }
        j++;
      }
      const selfClosing = src[j - 1] === '/';
      const attrs = parseAttrs(src.slice(attrStart, selfClosing ? j - 1 : j));

      const conditions: string[] = [];
      let map: JsxElement['map'] = null;
      for (const f of stack) {
        if (f.kind !== 'expr') continue;
        if (f.cond) {
          conditions.push(f.elseFrom !== null && i >= f.elseFrom ? `!(${f.cond})` : f.cond);
        }
        if (f.map) map = f.map;
      }

      const events: Record<string, EventInfo> = {};
      for (const [name, value] of Object.entries(attrs)) {
        if (!/^on[A-Z]/.test(name)) continue;
        const expr = attrInner(value);
        const t = trace(expr, bodies, callbackNames);
        events[name] = {
          expr,
          setters: [...t.setters],
          callbacks: [...t.callbacks],
          stopsPropagation: /stopPropagation/.test(expr)
        };
      }

      const cls = attrs.className
        ? analyseClassName(attrs.className)
        : { literals: [], fromExpr: [] };
      const parentFrame = openEls().pop();
      const el: JsxElement = {
        id: elements.length,
        tag,
        attrs,
        testId: testIdFrom(attrs['data-testid']),
        parent: parentFrame ? parentFrame.id : null,
        events,
        text: [],
        interpolations: [],
        ownInterpolations: [],
        ownText: [],
        classLiterals: cls.literals,
        classFromExpr: cls.fromExpr,
        conditions,
        map
      };
      elements.push(el);
      if (!selfClosing) stack.push({ kind: 'el', id: el.id, tag });
      i = j + 1;
      textStart = i;
      continue;
    }

    if (c === '{') {
      if (inChildren()) addText(src.slice(textStart, i));
      const end = skipBalanced(src, i);
      const expr = src.slice(i + 1, end - 1).trim();
      if (!/<[A-Za-z>]/.test(expr)) {
        if (inChildren() && !expr.startsWith('/*')) addInterp(expr);
        i = end;
        textStart = i;
        continue;
      }
      // Expression containing JSX: record its gating condition or map
      // source, then keep scanning inside it.
      const exprStart = i + 1 + (src.slice(i + 1).length - src.slice(i + 1).trimStart().length);
      let cond: string | null = null;
      let elseFrom: number | null = null;
      let mapInfo: ExprFrame['map'] = null;
      const mm = expr.match(/^([\w.?]+?)\??\.map\(\s*\(?\s*(\w+)/);
      // Array.from({ length: n }, (_, i) => ...), [...Array(n)].map((_, i) => ...)
      const fromLen =
        expr.match(/^Array\.from\(\s*\{\s*length\s*:\s*([^},]+?)\s*\}\s*,\s*\(\s*\w+\s*,\s*(\w+)/) ??
        expr.match(/^\[\s*\.\.\.\s*Array\(\s*([^)]+?)\s*\)\s*\]\s*\.map\(\s*\(\s*\w+\s*,\s*(\w+)/);
      if (mm) mapInfo = { source: mm[1], item: mm[2] };
      else if (fromLen) mapInfo = { source: `Array(${fromLen[1]})`, item: fromLen[2], length: fromLen[1].trim() };
      else {
        const firstJsx = expr.search(/<[A-Za-z>]/);
        const head = expr.slice(0, firstJsx);
        const q = topLevelIndex(head, '?');
        const and = head.lastIndexOf('&&');
        if (q !== -1 && (and === -1 || q > and)) {
          cond = head.slice(0, q).trim();
          const colon = topLevelIndex(expr.slice(q + 1), ':');
          if (colon !== -1) elseFrom = exprStart + q + 1 + colon;
        } else if (and !== -1) {
          cond = head.slice(0, and).trim();
        }
      }
      stack.push({ kind: 'expr', end: end - 1, cond, elseFrom, map: mapInfo });
      i = i + 1;
      textStart = i;
      continue;
    }

    i++;
  }

  return facts;
}
