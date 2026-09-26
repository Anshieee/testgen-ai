import { ComponentAnalysis, PropDefinition } from './types';
import { JsxElement, attrInner, isLiteralAttr } from './jsx-analysis';
import { readFixtures, ComponentFixtures, VariantInfo } from './fixture-reader';

/**
 * Turns one acceptance criterion into a Playwright test body.
 *
 * Every rule is grounded in facts recovered from the component source
 * (src/jsx-analysis.ts) and the harness fixtures (src/fixture-reader.ts):
 * which element fires which callback, which element reveals which, which
 * prop an element renders, which class is applied on which condition.
 *
 * A rule only fires when it can assert the specific claim the criterion
 * makes. When nothing applies the caller emits test.fixme(), so a criterion
 * is never reported as covered by an assertion about something else.
 */

export interface SynthesizedAssertion {
  body: string;
  variant: string;
  rule: string;
  /** Lines that must run before the first page.goto (e.g. clock install). */
  before: string[];
}

/** Navigate to a variant and wait until the harness has mounted it. */
export function gotoLines(component: string, variant: string): string[] {
  return [
    `await page.goto('/?component=${component}&variant=${variant}');`,
    `await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();`
  ];
}

// ---------------------------------------------------------------------------
// vocabulary
// ---------------------------------------------------------------------------

const SYNONYMS: Record<string, string> = {
  previous: 'prev',
  btn: 'button',
  dialog: 'modal',
  red: 'danger',
  highlighted: 'highlight',
  checkmark: 'check'
};

/** Words that carry no information about which element or behaviour. */
const STOP = new Set(
  (
    'a an the is are be been being was were it its this that these those when while with without and or of to on in ' +
    'at by for from as into via can could should will would must may has have had do does not no each all any ' +
    'every some prop props properly proper correctly correct clearly gracefully available provided appropriate ' +
    'support supports supported handle handles handled handling allow allows using use uses used based there ' +
    'their them they e g eg ie etc new also only just then than so such both either one two data-testid'
  ).split(' ')
);

function canon(word: string): string {
  let w = word.toLowerCase().replace(/'s$/, '');
  if (SYNONYMS[w]) return SYNONYMS[w];
  if (w.length > 3) {
    if (w.endsWith('ies')) w = w.slice(0, -3) + 'y';
    else if (/(ses|xes|ches|shes)$/.test(w)) w = w.slice(0, -2);
    else if (w.endsWith('s') && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
  }
  return SYNONYMS[w] ?? w;
}

function splitWords(s: string): string[] {
  return s
    .replace(/\$\{[^}]*\}/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean);
}

function words(s: string): string[] {
  return [...new Set(splitWords(s).map(canon).filter(w => !STOP.has(w)))];
}

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
const reEsc = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

// ---------------------------------------------------------------------------
// context
// ---------------------------------------------------------------------------

interface Ctx {
  a: ComponentAnalysis;
  raw: string;
  c: string; // lower-case criterion
  w: Set<string>;
  els: JsxElement[];
  fx: ComponentFixtures;
  compWords: Set<string>;
  stateNames: string[];
}

type Out = { variant: string; lines: string[]; before?: string[] } | null;

function has(ctx: Ctx, re: RegExp): boolean {
  return re.test(ctx.c);
}

// ---------------------------------------------------------------------------
// elements: identity, selectors, scoring
// ---------------------------------------------------------------------------

function isDyn(el: JsxElement): boolean {
  return !!el.testId && el.testId.dynamic;
}

function addressable(el: JsxElement): boolean {
  if (el.testId) return el.testId.prefix.length > 0;
  return isLiteralAttr(el.attrs.role);
}

function sel(ctx: Ctx, el: JsxElement): string {
  if (el.testId && el.testId.prefix) {
    if (!el.testId.dynamic) return `[data-testid="${el.testId.raw}"]`;
    const p = el.testId.prefix;
    // Exclude differently-tagged elements that share the prefix, e.g.
    // "tab-list" when selecting tabs by "tab-", or "page-info" for "page-".
    const clash = ctx.els.filter(
      o => o !== el && o.testId && o.testId.prefix.startsWith(p) && o.tag !== el.tag && !o.testId.dynamic
    );
    const dynClash = ctx.els.filter(
      o => o !== el && o.testId && o.testId.dynamic && o.testId.prefix.startsWith(p) && o.testId.prefix !== p
    );
    return (
      `[data-testid^="${p}"]` +
      clash.map(o => `:not([data-testid="${o.testId!.raw}"])`).join('') +
      dynClash.map(o => `:not([data-testid^="${o.testId!.prefix}"])`).join('')
    );
  }
  return `[role="${attrInner(el.attrs.role)}"]`;
}

function loc(ctx: Ctx, el: JsxElement, pick: 'first' | 'all' | number = 'first'): string {
  const base = `page.locator('${sel(ctx, el)}')`;
  if (!isDyn(el) || pick === 'all') return base;
  return pick === 'first' ? `${base}.first()` : `${base}.nth(${pick})`;
}

function inputType(el: JsxElement): string {
  return el.tag === 'input' ? attrInner(el.attrs.type) || 'text' : '';
}

function elTokens(el: JsxElement): { id: Set<string>; extra: Set<string> } {
  const id = new Set<string>();
  const extra = new Set<string>();
  if (el.testId) splitWords(el.testId.dynamic ? el.testId.prefix : el.testId.raw).forEach(w => id.add(canon(w)));
  const t = inputType(el);
  if (el.tag === 'button' || t === 'submit') extra.add('button');
  if (t) {
    extra.add('input');
    extra.add(canon(t));
  }
  if (t === 'checkbox') extra.add('checkbox');
  if (/^h[1-6]$/.test(el.tag)) extra.add('title');
  if (el.tag === 'form') extra.add('form');
  if (isLiteralAttr(el.attrs.role)) extra.add(canon(attrInner(el.attrs.role)));
  if (isLiteralAttr(el.attrs['aria-label'])) splitWords(attrInner(el.attrs['aria-label'])).forEach(w => extra.add(canon(w)));
  el.ownText.forEach(s => splitWords(s).forEach(w => extra.add(canon(w))));
  if (isLiteralAttr(el.attrs.className)) splitWords(attrInner(el.attrs.className)).forEach(w => extra.add(canon(w)));
  if (el.attrs.className && !isLiteralAttr(el.attrs.className)) {
    const lit = attrInner(el.attrs.className).match(/^`([\w\s-]+)/);
    if (lit) splitWords(lit[1]).forEach(w => extra.add(canon(w)));
  }
  if (el.ownText.some(s => s.includes('×'))) extra.add('close');
  if (el.map) id.add(canon(el.map.item));
  return { id, extra };
}

function score(ctx: Ctx, el: JsxElement, ws: Set<string> = ctx.w): number {
  const { id, extra } = elTokens(el);
  let s = 0;
  let hits = 0;
  for (const w of ws) {
    if (id.has(w)) {
      s += ctx.compWords.has(w) && id.size > 1 ? 0.5 : 2;
      hits++;
    } else if (extra.has(w)) s += 1;
  }
  if (s > 0) {
    s -= 0.25 * Math.max(0, id.size - hits);
    if (unreachable(ctx, el)) s -= 1.5;
  }
  return s;
}

/** Rendered only under a derived condition no interaction controls. */
function unreachable(ctx: Ctx, el: JsxElement): boolean {
  return el.conditions.length > 0 && !gatingStates(ctx, el).length && !el.conditions.every(c => propNames(ctx).some(p => refs(c, p)));
}

const PURPOSE = /^(true|false|variant|mode|toggle|click|clicking|interaction|render|display|show|visible|present|contain|appear|include|text|component|clickable|navigation|accessibility|accessible|customizable|customisable|customize|customise|custom|value|provided|passed|given|supplied|work|state)$/;

function withAncestors(ctx: Ctx, els: JsxElement[]): JsxElement[] {
  const out = new Set<JsxElement>();
  for (const e of els) {
    let cur: JsxElement | null = e;
    while (cur) {
      out.add(cur);
      cur = cur.parent !== null ? ctx.els[cur.parent] : null;
    }
  }
  return [...out];
}

/** Criterion words not explained by the chosen elements, props or callbacks. */
function uncovered(ctx: Ctx, chosen: JsxElement[], extraWords: string[] = []): string[] {
  const covered = new Set<string>(extraWords.map(canon));
  chosen.forEach(e => {
    const { id, extra } = elTokens(e);
    id.forEach(x => covered.add(x));
    extra.forEach(x => covered.add(x));
  });
  ctx.a.props.forEach(p => splitWords(p.name).forEach(w => covered.add(canon(w))));
  return [...ctx.w].filter(w => !covered.has(w) && !ctx.compWords.has(w) && !PURPOSE.test(w) && !/^\d+$/.test(w));
}

function best(ctx: Ctx, pool: JsxElement[], min = 2, ws: Set<string> = ctx.w): JsxElement | null {
  let top: JsxElement | null = null;
  let topScore = min - 0.001;
  for (const el of pool) {
    if (!addressable(el)) continue;
    const s = score(ctx, el, ws);
    if (s > topScore) {
      top = el;
      topScore = s;
    }
  }
  return top;
}

function allMatching(ctx: Ctx, pool: JsxElement[], min = 2): JsxElement[] {
  return pool.filter(el => addressable(el) && score(ctx, el) >= min);
}

function propNames(ctx: Ctx): string[] {
  return ctx.a.props.map(p => p.name);
}

/** Props the criterion names, exactly ("title prop") or by words ("total pages"). */
function mentionedProps(ctx: Ctx): string[] {
  return propNames(ctx).filter(p => {
    if (new RegExp(`\\b${reEsc(p.toLowerCase())}\\b`).test(ctx.c)) return true;
    const parts = splitWords(p).map(x => canon(x));
    if (parts.length < 2) return false;
    const cw = splitWords(ctx.c).map(canon);
    const same = (a: string, b: string) => a === b || (b.length > 3 && a.startsWith(b) && a.length - b.length <= 3);
    for (let i = 0; i + parts.length <= cw.length; i++) {
      if (parts.every((x, k) => same(cw[i + k], x))) return true;
    }
    // "filtering by status prop" for filterStatus
    if (/\bprop\b/.test(ctx.c) && parts.every(x => cw.some(w => same(w, x)))) return true;
    return false;
  });
}

function mentionedCallbacks(ctx: Ctx): string[] {
  return ctx.a.callbacks.map(c => c.name).filter(n => ctx.c.includes(n.toLowerCase()));
}

function refs(expr: string, name: string): boolean {
  return new RegExp(`(^|[^\\w.])${reEsc(name)}\\b`).test(expr);
}

// ---------------------------------------------------------------------------
// fixtures / variants
// ---------------------------------------------------------------------------

function variants(ctx: Ctx): VariantInfo[] {
  return ctx.fx.variants.length ? ctx.fx.variants : [{ name: 'default', props: {} }];
}

function variantWith(ctx: Ctx, prop: string, pred: (v: string) => boolean = v => v !== 'false'): string | null {
  const vs = variants(ctx);
  const ordered = [...vs.filter(v => v.name === 'default'), ...vs.filter(v => v.name !== 'default')];
  const hit = ordered.find(v => v.props[prop] !== undefined && v.props[prop] !== 'spy' && pred(v.props[prop]));
  return hit ? hit.name : null;
}

function variantWithout(ctx: Ctx, prop: string): string | null {
  const vs = variants(ctx);
  const ordered = [...vs.filter(v => v.name === 'default'), ...vs.filter(v => v.name !== 'default')];
  const hit = ordered.find(v => v.props[prop] === undefined || v.props[prop] === 'false');
  return hit ? hit.name : null;
}

function literalOf(ctx: Ctx, variant: string, prop: string): string | null {
  const v = variants(ctx).find(x => x.name === variant)?.props[prop];
  if (!v || v === 'spy' || v === 'expr') return null;
  return v.replace(/^['"]|['"]$/g, '');
}

/** A variant named by a word of the criterion ("last page" -> 'last'). */
function variantByWord(ctx: Ctx): string | null {
  for (const v of variants(ctx)) {
    if (v.name === 'default') continue;
    const n = canon(v.name);
    for (const w of ctx.w) {
      if (w === n || (w.length > 3 && n.startsWith(w)) || (n.length > 3 && w.startsWith(n))) return v.name;
    }
  }
  return null;
}

function variantExists(ctx: Ctx, name: string): boolean {
  return variants(ctx).some(v => v.name === name);
}

function route(ctx: Ctx, variant: string): string {
  return `/?component=${ctx.a.name}&variant=${variant}`;
}

function goto(ctx: Ctx, variant: string): string {
  return gotoLines(ctx.a.name, variant).join('\n');
}

// ---------------------------------------------------------------------------
// gating: which elements need an interaction before they exist
// ---------------------------------------------------------------------------

function gatingStates(ctx: Ctx, el: JsxElement): string[] {
  return ctx.stateNames.filter(s => el.conditions.some(c => refs(c, s)));
}

interface Trigger {
  el: JsxElement;
  action: 'click' | 'hover' | 'type';
  state: string;
}

/** `value`, `value.length > 0`, `value.trim() !== ''`: rendered once the text is non-empty. */
function nonEmptyGate(cond: string, state: string): boolean {
  const s = reEsc(state);
  const re = new RegExp(`^${s}(\\.trim\\(\\))?(\\.length)?(\\s*(>\\s*0|>=\\s*1|!==?\\s*(''|""|0)))?$`);
  return cond
    .split('&&')
    .map(x => x.trim().replace(/^\((.*)\)$/, '$1').trim())
    .some(part => re.test(part));
}

/** A text field that sets `state` as the user types. */
function typingFieldFor(ctx: Ctx, state: string): JsxElement | null {
  const setter = ctx.a.jsx.setters[state];
  return (
    ctx.els.find(
      e =>
        (e.tag === 'textarea' || (e.tag === 'input' && !/checkbox|radio|file|submit|button|range/.test(inputType(e)))) &&
        addressable(e) &&
        !isDyn(e) &&
        !!e.events.onChange?.setters.includes(setter)
    ) ?? null
  );
}

function triggerFor(ctx: Ctx, el: JsxElement): Trigger | null {
  for (const state of gatingStates(ctx, el)) {
    const setter = ctx.a.jsx.setters[state];
    for (const [ev, action] of [
      ['onClick', 'click'],
      ['onMouseEnter', 'hover']
    ] as const) {
      const cands = ctx.els.filter(
        t => t !== el && addressable(t) && t.events[ev]?.setters.includes(setter) && !gatingStates(ctx, t).includes(state)
      );
      const sameMap = cands.find(t => el.map && t.map && t.map.source === el.map.source);
      const pick = sameMap ?? cands[0];
      if (pick) return { el: pick, action, state };
    }
    // Shown once the text is non-empty: type into the field that sets it.
    if (el.conditions.some(c => nonEmptyGate(c, state))) {
      const field = typingFieldFor(ctx, state);
      if (field && field !== el) return { el: field, action: 'type', state };
    }
  }
  return null;
}

/**
 * Lines that make `el` present. Returns null when it is gated by component
 * state that no addressable element can change (e.g. an error message only
 * shown after validation, which rules handle explicitly).
 */
function reveal(ctx: Ctx, el: JsxElement, depth = 0): string[] | null {
  if (depth > 3) return null;
  const states = gatingStates(ctx, el);
  if (!states.length) return [];
  const t = triggerFor(ctx, el);
  if (!t) return null;
  const pre = reveal(ctx, t.el, depth + 1);
  if (pre === null) return null;
  const target = isDyn(t.el) ? `${loc(ctx, t.el, 'all')}.first()` : loc(ctx, t.el);
  return [...pre, t.action === 'type' ? `await ${target}.pressSequentially('abc');` : `await ${target}.${t.action}();`];
}

/** reveal(), refusing when a trigger on the way is disabled in `variant` (a disabled field cannot be typed into). */
function revealIn(ctx: Ctx, el: JsxElement, variant: string, depth = 0): string[] | null {
  if (depth > 3) return null;
  if (!gatingStates(ctx, el).length) return [];
  const t = triggerFor(ctx, el);
  if (!t || !enabledInVariant(ctx, t.el, variant)) return null;
  const pre = revealIn(ctx, t.el, variant, depth + 1);
  if (pre === null) return null;
  const target = isDyn(t.el) ? `${loc(ctx, t.el, 'all')}.first()` : loc(ctx, t.el);
  return [...pre, t.action === 'type' ? `await ${target}.pressSequentially('abc');` : `await ${target}.${t.action}();`];
}

// ---------------------------------------------------------------------------
// shared snippets
// ---------------------------------------------------------------------------

function calledLine(cb: string, negate = false): string {
  return `expect(await callNames(page)).${negate ? 'not.' : ''}toContain('${cb}');`;
}

function firesOf(el: JsxElement): string[] {
  return [...new Set(Object.values(el.events).flatMap(e => e.callbacks))];
}

/**
 * True unless the element's `disabled` attribute depends on something other
 * than props (component state, derived locals like atMin), in which case we
 * cannot know it is clickable in that fixture and must not assume so.
 */
function enabledInVariant(ctx: Ctx, el: JsxElement, variant: string): boolean {
  const raw = el.attrs.disabled;
  if (raw === undefined || isLiteralAttr(raw)) return true;
  const expr = attrInner(raw).replace(/^\{|\}$/g, '');
  const ids = [...new Set(expr.match(/[A-Za-z_$][\w$]*/g) ?? [])].filter(x => !/^(true|false|null|undefined)$/.test(x));
  const props = variants(ctx).find(x => x.name === variant)?.props ?? {};
  const aliases = ctx.a.jsx.propAliases ?? {};
  return ids.every(id => {
    const prop = aliases[id] ?? id;
    if (!propNames(ctx).includes(prop)) return false; // state or a local: unknown
    const v = props[prop] ?? ctx.a.jsx.propDefaults[prop];
    return v === undefined || v === 'false';
  });
}

function cbParamIsPrimitive(p: PropDefinition | undefined): boolean {
  if (!p) return false;
  const m = p.type.match(/^\s*\(\s*\w+\s*\??\s*:\s*([\w\[\]]+)/);
  return !!m && /^(string|number|boolean)$/.test(m[1]);
}

function sampleValue(type: string): string {
  switch (type) {
    case 'email':
      return 'user@example.com';
    case 'password':
      return 'Passw0rd123!';
    case 'number':
      return '1';
    default:
      return 'test value';
  }
}

function fileSpec(name: string, bytes: number): string {
  return `{ name: '${name}', mimeType: 'text/plain', buffer: Buffer.alloc(${bytes}, 'a') }`;
}

/**
 * Messages a component can put in its error element, read from the source:
 * setError('Multiple files not allowed'), setError(`File size exceeds ${maxSize} bytes`).
 * Returned as a JS expression producing the expected text.
 */
function errorMessage(ctx: Ctx, errorEl: JsxElement, hints: RegExp): string | null {
  const state = ctx.stateNames.find(st => errorEl.ownInterpolations.includes(st));
  const setter = state ? ctx.a.jsx.setters[state] : null;
  if (!setter) return null;
  const re = new RegExp(`${setter}\\(\\s*(['\`])((?:(?!\\1).)+)\\1\\s*\\)`, 'g');
  for (const m of ctx.a.source.matchAll(re)) {
    const text = m[2];
    if (!hints.test(text.toLowerCase())) continue;
    if (m[1] === "'") return `'${esc(text)}'`;
    // template literal: only plain props may be interpolated
    const exprs = [...text.matchAll(/\$\{(\w+)\}/g)].map(x => x[1]);
    if (!exprs.every(e => propNames(ctx).includes(e))) return null;
    return '`' + text.replace(/\$\{(\w+)\}/g, (_, e) => `\${await prop(page, '${e}')}`) + '`';
  }
  return null;
}

// ---------------------------------------------------------------------------
// rules
// ---------------------------------------------------------------------------

type RuleFn = (ctx: Ctx) => Out;
const rules: [string, RuleFn][] = [];
const rule = (name: string, fn: RuleFn) => rules.push([name, fn]);

// --- prop-driven visibility of the whole component ----------------------------
rule('render-when-prop', ctx => {
  const m = ctx.c.match(/\b(hidden|visible|shown|rendered|displayed)\b.*\bwhen (\w+)(?: prop)? is (true|false)\b/);
  if (!m) return null;
  const prop = propNames(ctx).find(p => p.toLowerCase() === m[2]);
  const early = ctx.a.jsx.earlyReturnNull;
  if (!prop || !early || !refs(early, prop)) return null;
  const variant = variantWith(ctx, prop, v => v === m[3]);
  if (!variant) return null;
  const hidden = m[1] === 'hidden';
  const root = ctx.els.find(addressable);
  if (!root) return null;
  return {
    variant,
    lines: hidden
      ? [
          `// ${ctx.a.name} returns null when ${early}: nothing may be rendered.`,
          `await expect(page.locator('[data-testid="harness-root"]')).toBeEmpty();`
        ]
      : [`await expect(${loc(ctx, root)}).toBeVisible();`]
  };
});

// --- uniqueness of dynamic ids ------------------------------------------------
rule('unique-testids', ctx => {
  if (!has(ctx, /unique data-testid|each .*unique|unique .*testid/)) return null;
  const pool = ctx.els.filter(e => isDyn(e) && e.map);
  const el = best(ctx, pool, 0.5) ?? pool[0];
  if (!el) return null;
  const pre = reveal(ctx, el);
  if (pre === null) return null;
  return {
    variant: 'default',
    lines: [
      ...pre,
      `const ids = await ${loc(ctx, el, 'all')}.evaluateAll(els => els.map(e => e.getAttribute('data-testid')));`,
      `expect(ids.length).toBeGreaterThan(1);`,
      `expect(new Set(ids).size).toBe(ids.length);`
    ]
  };
});

// --- keyboard activation of a disclosure --------------------------------------
rule('keyboard-toggle', ctx => {
  if (!has(ctx, /keyboard|\benter\b|\bspace\b/)) return null;
  const pair = togglePair(ctx);
  if (!pair || pair.trigger.tag !== 'button' || pair.action !== 'click') return null;
  const t = loc(ctx, pair.trigger);
  const p = `${loc(ctx, pair.panel, 'all')}`;
  return {
    variant: 'default',
    lines: [
      `await ${t}.focus();`,
      `await page.keyboard.press('Enter');`,
      `await expect(${p}.first()).toBeVisible();`,
      `await page.keyboard.press('Space');`,
      `await expect(${p}).toHaveCount(0);`
    ]
  };
});

// --- table columns ------------------------------------------------------------
rule('columns', ctx => {
  const m = ctx.raw.match(/columns?\s*:\s*(.+)$/i);
  if (!m) return null;
  const items = m[1].split(/,|\band\b/).map(s => s.trim()).filter(Boolean);
  const lines: string[] = [];
  for (const item of items) {
    const iw = new Set(words(item));
    const header = ctx.els.find(e => e.tag === 'th' && e.ownText.some(t => iw.has(canon(splitWords(t)[0] ?? ''))));
    if (header) {
      const name = header.ownText[0];
      lines.push(`await expect(page.getByRole('columnheader', { name: '${esc(name)}' })).toBeVisible();`);
      continue;
    }
    const inHeader = ctx.els.filter(e => {
      let p = e.parent;
      while (p !== null) {
        if (ctx.els[p].tag === 'th') return true;
        p = ctx.els[p].parent;
      }
      return false;
    });
    const el = best(ctx, inHeader, 1, iw);
    if (!el) return null;
    lines.push(`await expect(${loc(ctx, el)}).toBeVisible();`);
  }
  return lines.length ? { variant: 'default', lines } : null;
});

// --- two-state components: state -> rendered text / class / aria ------------------

/** Verbs that mean the criterion describes an interaction, not a static render. */
const ACT = /\b(click|clicks|clicking|clicked|press|presses|pressing|tap|taps|tapping|flip|flips|flipping|toggles|toggling)\b/;

/** Literal value of a boolean state (or prop) in a variant: 'true' | 'false' | null. */
function initialBool(ctx: Ctx, name: string, variant: string): 'true' | 'false' | null {
  const aliases = ctx.a.jsx.propAliases ?? {};
  const st = ctx.a.state.find(x => x.name === name);
  const init = st ? (st.initialValue ?? '').trim() : name;
  if (init === 'true' || init === 'false') return init;
  if (!/^\w+$/.test(init)) return null;
  const prop = aliases[init] ?? (propNames(ctx).includes(init) ? init : null);
  if (!prop) return null;
  const v = variants(ctx).find(x => x.name === variant)?.props[prop];
  if (v === 'true' || v === 'false') return v;
  if (v !== undefined) return null;
  const d = ctx.a.jsx.propDefaults[prop] ?? ctx.a.jsx.propDefaults[init];
  if (d === 'true' || d === 'false') return d;
  // An optional boolean prop left unset is undefined, i.e. falsy.
  const def = ctx.a.props.find(x => x.name === prop);
  return def && def.optional && /^boolean$/.test(def.type.trim()) ? 'false' : null;
}

/** Truth value of a bare `x` / `!x` condition given x's value. */
function evalCond(cond: string, name: string, value: 'true' | 'false'): boolean | null {
  const c = cond.trim().replace(/^\((.*)\)$/, '$1').trim();
  if (c === name) return value === 'true';
  if (c === `!${name}` || c === `!(${name})`) return value !== 'true';
  return null;
}

/** The single addressable, enabled-by-default element whose click flips `state`. */
function flipperFor(ctx: Ctx, state: string): JsxElement | null {
  const setter = ctx.a.jsx.setters[state];
  if (!setter) return null;
  const body = ctx.a.source;
  // The update must invert the state: setX(!x), setX(prev => !prev), or next = !x; setX(next)
  const inverts =
    new RegExp(`${setter}\\(\\s*!\\s*${state}\\b`).test(body) ||
    new RegExp(`${setter}\\(\\s*\\(?\\s*(\\w+)\\s*\\)?\\s*=>\\s*!\\s*\\1\\b`).test(body) ||
    new RegExp(`(\\w+)\\s*=\\s*!\\s*${state}\\b[\\s\\S]{0,80}${setter}\\(\\s*\\1\\s*\\)`).test(body);
  if (!inverts) return null;
  const cands = ctx.els.filter(e => addressable(e) && !isDyn(e) && e.events.onClick?.setters.includes(setter));
  return cands.length === 1 ? cands[0] : null;
}

/** Quoted strings in the criterion that are not test ids, props or attribute values. */
function quotedValues(ctx: Ctx): string[] {
  const ids = new Set(ctx.els.filter(e => e.testId).map(e => e.testId!.raw));
  const out: string[] = [];
  for (const m of ctx.raw.matchAll(/"([^"]+)"|`([^`]+)`/g)) {
    const q = (m[1] ?? m[2]).trim();
    const before = ctx.raw.slice(0, m.index).trimEnd();
    if (/=$/.test(before)) continue; // data-testid="x", aria-x="y"
    if (ids.has(q) || propNames(ctx).includes(q) || ctx.a.callbacks.some(c => c.name === q)) continue;
    if (/^(true|false)$/.test(q) || /^aria-/.test(q) || /^[\w-]+=/.test(q)) continue;
    out.push(q);
  }
  return out;
}

/** Variant chosen by "when the `x` prop is true/false"; 'default' otherwise. */
function propStateVariant(ctx: Ctx): string | null {
  const named = mentionedProps(ctx).filter(p => ctx.a.props.find(x => x.name === p && /boolean/.test(x.type)));
  if (!named.length) return 'default';
  const p = named[0];
  if (new RegExp(`${reEsc(p.toLowerCase())}\\W+(prop\\W+)?(is|=|set to)\\W+true`).test(ctx.c)) return variantWith(ctx, p, v => v === 'true');
  if (new RegExp(`${reEsc(p.toLowerCase())}\\W+(prop\\W+)?(is|=|set to)\\W+false`).test(ctx.c)) return variantWith(ctx, p, v => v === 'false') ?? variantWithout(ctx, p);
  return 'default';
}

const TERNARY_TEXT = /^\s*(.+?)\s*\?\s*(['"`])((?:(?!\2).)*)\2\s*:\s*(['"`])((?:(?!\4).)*)\4\s*$/;

rule('state-text', ctx => {
  const quotes = quotedValues(ctx);
  if (!quotes.length || quotes.length > 2) return null;
  for (const el of ctx.els) {
    if (!addressable(el)) continue;
    for (const expr of el.ownInterpolations) {
      const m = expr.match(TERNARY_TEXT);
      if (!m) continue;
      const [, cond, , yes, , no] = m;
      if (!quotes.every(q => q === yes || q === no)) continue;
      const pre = reveal(ctx, el);
      if (pre === null) return null;
      const target = loc(ctx, el);
      const variant = propStateVariant(ctx);
      if (!variant) return null;

      if (!has(ctx, ACT)) {
        if (quotes.length !== 1) return null;
        return { variant, lines: [...pre, `await expect(${target}).toHaveText('${esc(quotes[0])}');`] };
      }

      const state = ctx.stateNames.find(st => refs(cond, st));
      if (!state) return null;
      const flipper = flipperFor(ctx, state);
      const init = initialBool(ctx, state, variant);
      if (!flipper || !init) return null;
      const truth = evalCond(cond, state, init);
      if (truth === null) return null;
      const now = truth ? yes : no;
      const other = truth ? no : yes;
      const click = `await ${loc(ctx, flipper)}.click();`;
      const lines = [...pre, `const shown = ${target};`];
      if (quotes.length === 2) {
        const [from, to] = quotes;
        if (from === to) return null;
        if (from !== now) lines.push(`await expect(shown).toHaveText('${esc(now)}');`, click);
        lines.push(`await expect(shown).toHaveText('${esc(from)}');`, click, `await expect(shown).toHaveText('${esc(to)}');`);
      } else {
        if (quotes[0] !== other) return null;
        lines.push(`await expect(shown).toHaveText('${esc(now)}');`, click, `await expect(shown).toHaveText('${esc(other)}');`);
      }
      return { variant, lines };
    }
  }
  return null;
});

// --- lists built from a count, formatted values, cumulative and hover styling ------

/** Numeric value of a length expression (literal or prop) in a variant. */
function lengthValue(ctx: Ctx, expr: string, variant: string): number | null {
  const e = expr.trim();
  if (/^\d+$/.test(e)) return Number(e);
  const aliases = ctx.a.jsx.propAliases ?? {};
  const prop = aliases[e] ?? (propNames(ctx).includes(e) ? e : null);
  if (!prop) return null;
  const v = variants(ctx).find(x => x.name === variant)?.props[prop];
  if (v !== undefined) return /^\d+$/.test(v) ? Number(v) : null;
  const d = ctx.a.jsx.propDefaults[prop] ?? ctx.a.jsx.propDefaults[e];
  return d !== undefined && /^\d+$/.test(d) ? Number(d) : null;
}

rule('item-count', ctx => {
  if (!has(ctx, /number of|how many|\bcount\b|renders? \d+|\(default \d+\)/)) return null;
  const pool = ctx.els.filter(e => isDyn(e) && e.map?.length);
  const el = best(ctx, pool, 1);
  if (!el) return null;
  const pre = reveal(ctx, el);
  if (pre === null) return null;
  const variant = 'default';
  const said = ctx.c.match(/\b(\d+)\b/);
  const n = said ? Number(said[1]) : lengthValue(ctx, el.map!.length!, variant);
  if (n === null) return null;
  return { variant, lines: [...pre, `await expect(${loc(ctx, el, 'all')}).toHaveCount(${n});`] };
});

rule('template-text', ctx => {
  const quote = [...ctx.raw.matchAll(/"([^"]*<[^>]+>[^"]*)"/g)].map(m => m[1])[0];
  if (!quote) return null;
  const qStatics = quote.split(/<[^>]+>/).map(x => x.replace(/\s+/g, ' '));
  for (const el of ctx.els) {
    if (!addressable(el)) continue;
    for (const expr of el.ownInterpolations) {
      const t = expr.match(/`([^`]*)`/);
      if (!t) continue;
      const exprs = [...t[1].matchAll(/\$\{([^}]+)\}/g)].map(m => m[1].trim());
      const statics = t[1].split(/\$\{[^}]+\}/).map(x => x.replace(/\s+/g, ' '));
      if (exprs.length !== qStatics.length - 1) continue;
      if (statics.length !== qStatics.length || statics.some((x, i) => x !== qStatics[i])) continue;
      const variant = 'default';
      const parts: string[] = [];
      statics.forEach((st, i) => {
        parts.push(reEsc(st));
        if (i < exprs.length) {
          // State changes with interaction; only props have a value known up front.
          const isState = ctx.stateNames.some(st => refs(exprs[i], st));
          const known = isState ? null : lengthValue(ctx, exprs[i], variant);
          parts.push(known !== null ? String(known) : '\\d+');
        }
      });
      const re = `/^${parts.join('')}$/`;
      const pre = reveal(ctx, el);
      if (pre === null) return null;
      const lines = [...pre];
      if (has(ctx, ACT)) {
        const states = ctx.stateNames.filter(st => exprs.some(x => refs(x, st)) || refs(expr, st));
        const setters = states.map(st => ctx.a.jsx.setters[st]);
        const trig = ctx.els.find(e => addressable(e) && e.events.onClick?.setters.some(x => setters.includes(x)));
        if (!trig) return null;
        if (isDyn(trig)) {
          lines.push(`const items = ${loc(ctx, trig, 'all')};`, `const n = await items.count();`, `expect(n).toBeGreaterThan(0);`, `await items.nth(Math.min(2, n - 1)).click();`);
        } else lines.push(`await ${loc(ctx, trig)}.click();`);
      }
      lines.push(`await expect(${loc(ctx, el)}).toHaveText(${re});`);
      return { variant, lines };
    }
  }
  return null;
});

/** Class named by the criterion (quoted, backticked or "(x class)"), or found by a root word. */
function namedClassOn(ctx: Ctx, el: JsxElement): string | null {
  const lits = el.classLiterals.filter(l => !l.cond.startsWith('!('));
  const named = [...ctx.raw.matchAll(/[`"'(]([\w-]+)[`"')]|\b([\w]+-[\w-]+) class\b/g)].map(m => m[1] ?? m[2]);
  const hit = lits.find(l => named.includes(l.cls));
  if (hit) return hit.cls;
  const roots = [...ctx.w].map(w => w.replace(/^(un|non)/, '')).filter(w => w.length > 3);
  const byWord = lits.find(l => roots.some(r => l.cls.split(/[-_]/).includes(r)));
  if (byWord) return byWord.cls;
  return lits.length === 1 && has(ctx, /highlight|style|styling|fill/) ? lits[0].cls : null;
}

rule('cumulative-class', ctx => {
  const upto = has(ctx, /\b(all|every) \w+ (before|preceding|up to|to the left of) (it|that|them)\b|\bup to and including\b/);
  const after = has(ctx, /\b(after|following) (the )?(selected|clicked|chosen|current)\b/) && has(ctx, /\bun\w+|\bnot\b|\bempty\b/);
  if (!upto && !after) return null;
  if (has(ctx, /hover/)) return null;
  const pool = ctx.els.filter(e => isDyn(e) && e.events.onClick && e.classLiterals.length);
  const el = best(ctx, pool, 1) ?? (pool.length === 1 ? pool[0] : null);
  if (!el) return null;
  const cls = namedClassOn(ctx, el);
  if (!cls) return null;
  const pre = reveal(ctx, el);
  if (pre === null) return null;
  const re = `/\\b${reEsc(cls)}\\b/`;
  const lines = [
    ...pre,
    `const items = ${loc(ctx, el, 'all')};`,
    `const n = await items.count();`,
    `expect(n).toBeGreaterThan(2);`,
    `const k = n > 3 ? 2 : 1;`,
    `await items.nth(k).click();`
  ];
  if (upto) lines.push(`for (let i = 0; i <= k; i++) await expect(items.nth(i)).toHaveClass(${re});`);
  if (after) lines.push(`for (let i = k + 1; i < n; i++) await expect(items.nth(i)).not.toHaveClass(${re});`);
  return { variant: 'default', lines };
});

rule('hover-preview', ctx => {
  if (!has(ctx, /hover|mouse/)) return null;
  const pool = ctx.els.filter(e => isDyn(e) && e.events.onMouseEnter?.setters.length && e.classLiterals.length);
  const el = best(ctx, pool, 1) ?? (pool.length === 1 ? pool[0] : null);
  if (!el) return null;
  const cls = namedClassOn(ctx, el);
  if (!cls) return null;
  const pre = reveal(ctx, el);
  if (pre === null) return null;
  const re = `/\\b${reEsc(cls)}\\b/`;
  const classes = `items.evaluateAll(els => els.map(e => e.className))`;
  const lines = [...pre, `const items = ${loc(ctx, el, 'all')};`, `const n = await items.count();`, `expect(n).toBeGreaterThan(2);`, `const k = n > 3 ? 2 : 1;`];

  const leaving = has(ctx, /mouse (away|out)|moving the mouse|mouse ?leave|leaves|un-?hover|revert/);
  if (leaving) {
    const leaveEl = ctx.els.find(e => e.events.onMouseLeave?.setters.length);
    if (!leaveEl) return null;
    lines.push(
      `const before = await ${classes};`,
      `await items.nth(k).hover();`,
      `expect(await ${classes}).not.toEqual(before);`,
      `const vp = page.viewportSize()!;`,
      `await page.mouse.move(vp.width - 2, vp.height - 2);`,
      `await expect.poll(() => ${classes}).toEqual(before);`
    );
    return { variant: 'default', lines };
  }

  lines.push(`await items.nth(k).hover();`);
  if (has(ctx, /\b(all|every) \w+ (before|preceding|up to) (it|that)\b/)) {
    lines.push(`for (let i = 0; i <= k; i++) await expect(items.nth(i)).toHaveClass(${re});`);
  } else lines.push(`await expect(items.nth(k)).toHaveClass(${re});`);

  if (has(ctx, /without chang|not chang|doesn't change|does not change/)) {
    // The element showing the committed state (set by click, not by hover) must not change.
    const clickSetters = el.events.onClick?.setters ?? [];
    const committed = ctx.stateNames.filter(st => clickSetters.includes(ctx.a.jsx.setters[st]));
    const shown = ctx.els.find(e => addressable(e) && !isDyn(e) && e.ownInterpolations.some(x => committed.some(st => refs(x, st))));
    if (!shown) return null;
    lines.splice(pre.length + 1, 0, `const committed = await ${loc(ctx, shown)}.textContent();`);
    lines.push(`await expect(${loc(ctx, shown)}).toHaveText(committed ?? '');`);
  }
  return { variant: 'default', lines };
});

// --- order and per-value styling ---------------------------------------------------

// "the title appears above the message"
rule('order', ctx => {
  const m = ctx.c.match(/\b([a-z]+)\s+(?:(?:appears?|is|are|shows?|renders?|displays?|comes?|sits?)\s+)?(above|below|before|after)\s+(?:the\s+)?([a-z]+)/);
  if (!m) return null;
  const [, a, rel, b] = m;
  const find = (w: string) => ctx.els.find(e => addressable(e) && !isDyn(e) && elTokens(e).id.has(canon(w)) && !ctx.compWords.has(canon(w)));
  const first = find(rel === 'above' || rel === 'before' ? a : b);
  const second = find(rel === 'above' || rel === 'before' ? b : a);
  if (!first || !second || first === second) return null;
  const pre = reveal(ctx, first);
  if (pre === null || reveal(ctx, second)?.length) return null;
  return {
    variant: 'default',
    lines: [
      ...pre,
      `await expect(${loc(ctx, first)}).toBeVisible();`,
      `await expect(${loc(ctx, second)}).toBeVisible();`,
      `// Document order; the harness loads no stylesheet, so "above" is checked as "comes first".`,
      `const inOrder = await page.evaluate(([x, y]) => {`,
      `  const a = document.querySelector(x)!, b = document.querySelector(y)!;`,
      `  return !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);`,
      `}, ['${sel(ctx, first)}', '${sel(ctx, second)}']);`,
      `expect(inOrder).toBe(true);`
    ]
  };
});

// --- quoted text ------------------------------------------------------------------
rule('quoted-text', ctx => {
  const q = ctx.raw.match(/"([^"]+)"/);
  if (!q || /[\w-]+="[^"]*"$/.test(ctx.raw.slice(0, (q.index ?? 0) + q[0].length).trim())) return null;
  if (/=\s*$/.test(ctx.raw.slice(0, q.index))) return null;
  const quote = q[1];
  const qTok = quote.split(/\s+/);
  const isWild = (t: string) => /^\d+$/.test(t) || /^[A-Z]$/.test(t);

  for (const el of ctx.els) {
    if (!addressable(el)) continue;
    // Rebuild the element's own template: literal words and {expr} slots.
    const tmpl: { lit?: string; expr?: string }[] = [];
    el.ownText.forEach(t => t.split(/\s+/).forEach(w => tmpl.push({ lit: w })));
    el.ownInterpolations.forEach(e => tmpl.push({ expr: e }));
    if (!tmpl.length) continue;
    const lits = tmpl.filter(t => t.lit).map(t => t.lit!.toLowerCase());
    const exprs = tmpl.filter(t => t.expr).map(t => t.expr!);
    const qLits = qTok.filter(t => !isWild(t)).map(t => t.toLowerCase());
    const qWild = qTok.filter(isWild).length;
    if (qLits.join(' ') !== lits.join(' ') || qWild !== exprs.length) continue;

    const variant = variantByWord(ctx) ?? 'default';
    if (unreachable(ctx, el) && variant === 'default') continue;
    const pre = reveal(ctx, el);
    if (pre === null) return null;
    if (!exprs.length) {
      return { variant, lines: [...pre, `await expect(${loc(ctx, el)}).toHaveText('${esc(quote)}');`] };
    }
    // Interpolations that are plain props: compare with the exact values.
    const props = propNames(ctx);
    if (exprs.every(e => props.includes(e))) {
      const order = qTok.map(t => (isWild(t) ? null : t));
      let k = 0;
      const parts = order.map(t => (t === null ? `\${${exprs[k++]}}` : t));
      return {
        variant,
        lines: [
          ...pre,
          ...exprs.map(e => `const ${e} = await prop(page, '${e}');`),
          `await expect(${loc(ctx, el)}).toHaveText(\`${parts.join(' ')}\`);`
        ]
      };
    }
    // Derived numbers ("Step {currentIndex + 1} of {steps.length}"): check
    // them against the rendered collection they describe.
    const marked = markedCollection(ctx);
    const lines = [...pre];
    const values: string[] = [];
    for (const e of exprs) {
      const lenOf = e.match(/^(\w+)\.length$/);
      const coll = lenOf ? ctx.els.find(x => x.map?.source === lenOf[1] && addressable(x) && isDyn(x)) : null;
      if (coll) {
        lines.push(`const total = await ${loc(ctx, coll, 'all')}.count();`);
        values.push('${total}');
      } else if (/current|index/i.test(e) && marked) {
        lines.push(
          `const position = (await markedIndex(page, '${sel(ctx, marked.el)}', '${marked.attr}'${marked.value ? `, '${marked.value}'` : ''})) + 1;`
        );
        values.push('${position}');
      } else return null;
    }
    let k = 0;
    const text = qTok.map(t => (isWild(t) ? values[k++] : t)).join(' ');
    lines.push(`await expect(${loc(ctx, el)}).toHaveText(\`${text}\`);`);
    return { variant, lines };
  }
  return null;
});

// --- file upload ----------------------------------------------------------------
function fileParts(ctx: Ctx) {
  const input = ctx.els.find(e => inputType(e) === 'file' && addressable(e));
  if (!input) return null;
  const onChange = input.events.onChange;
  const error = ctx.els.find(e => addressable(e) && !isDyn(e) && elTokens(e).id.has('error'));
  const item = ctx.els.find(e => isDyn(e) && e.map && e.tag === 'li') ?? ctx.els.find(e => isDyn(e) && e.map && !e.events.onClick);
  const list = ctx.els.find(e => addressable(e) && !isDyn(e) && elTokens(e).id.has('list'));
  const remove = ctx.els.find(e => isDyn(e) && e.events.onClick && elTokens(e).id.has('remove'));
  const zone = ctx.els.find(e => e.events.onDrop && addressable(e));
  const cbs = onChange?.callbacks ?? [];
  const errorCb = cbs.find(c => /error/i.test(c)) ?? null;
  const okCb = cbs.find(c => !/error/i.test(c)) ?? null;
  const inp = loc(ctx, input);
  const upload = (...files: string[]) => `await ${inp}.setInputFiles([${files.join(', ')}]);`;
  // A single-file input cannot receive two files from a user, but a drop
  // zone can: that is the only real path to the "multiple not allowed" branch.
  const dropTwo = zone
    ? [
        `const twoFiles = await page.evaluateHandle(() => {`,
        `  const dt = new DataTransfer();`,
        `  dt.items.add(new File(['one'], 'one.txt', { type: 'text/plain' }));`,
        `  dt.items.add(new File(['two'], 'two.txt', { type: 'text/plain' }));`,
        `  return dt;`,
        `});`,
        `await ${loc(ctx, zone)}.dispatchEvent('drop', { dataTransfer: twoFiles });`
      ]
    : null;
  return { input, error, item, list, remove, zone, errorCb, okCb, upload, dropTwo };
}

rule('file-upload', ctx => {
  const f = fileParts(ctx);
  if (!f) return null;
  const { error, item, list, remove, zone, errorCb, okCb, upload, dropTwo } = f;
  const itemCount = (n: number) => (item ? [`await expect(${loc(ctx, item, 'all')}).toHaveCount(${n});`] : []);

  if (zone && has(ctx, /drag(ging)? over|visual feedback|while dragging/)) {
    const cls = zone.classLiterals.find(l => ctx.stateNames.some(s => refs(l.cond, s)));
    if (!cls) return null;
    return {
      variant: 'default',
      lines: [
        `const dataTransfer = await page.evaluateHandle(() => new DataTransfer());`,
        `await ${loc(ctx, zone)}.dispatchEvent('dragover', { dataTransfer });`,
        `await expect(${loc(ctx, zone)}).toHaveClass(/\\b${reEsc(cls.cls)}\\b/);`
      ]
    };
  }
  if (zone && has(ctx, /\bdrag|\bdrop/) && !has(ctx, /picker|click|dialog|chooser/)) {
    const lines = [
      `const dataTransfer = await page.evaluateHandle(() => {`,
      `  const dt = new DataTransfer();`,
      `  dt.items.add(new File(['hello'], 'dropped.txt', { type: 'text/plain' }));`,
      `  return dt;`,
      `});`,
      `await ${loc(ctx, zone)}.dispatchEvent('drop', { dataTransfer });`
    ];
    if (list) lines.push(`await expect(${loc(ctx, list)}).toContainText('dropped.txt');`);
    const dropCb = zone.events.onDrop.callbacks.find(c => !/error/i.test(c));
    if (dropCb) lines.push(calledLine(dropCb));
    return { variant: 'default', lines };
  }
  if (zone && has(ctx, /picker|file dialog|file chooser|opens? .*file/)) {
    return {
      variant: 'default',
      lines: [
        `const chooser = page.waitForEvent('filechooser', { timeout: 3000 });`,
        `await ${loc(ctx, zone)}.click();`,
        `await chooser;`
      ]
    };
  }
  if (remove && item && has(ctx, /\b(deletes?|removes?)\b.*\b(file|selection|item|list)\b/) && !has(ctx, /\bshows?\b/)) {
    return {
      variant: 'default',
      lines: [
        upload(fileSpec('example.txt', 16)),
        ...itemCount(1),
        `await ${loc(ctx, remove)}.click();`,
        ...itemCount(0)
      ]
    };
  }
  if (has(ctx, /max ?size|too large|file size|exceeds/)) {
    const variant = variantWith(ctx, 'maxSize', v => /^\d+$/.test(v));
    if (!variant) return null;
    const max = Number(literalOf(ctx, variant, 'maxSize'));
    const lines = [`// maxSize=${max}: one byte over is rejected`, upload(fileSpec('too-big.txt', max + 1))];
    if (error) {
      const msg = errorMessage(ctx, error, /size|exceed|large/);
      lines.push(msg ? `await expect(${loc(ctx, error)}).toHaveText(${msg});` : `await expect(${loc(ctx, error)}).toBeVisible();`);
    }
    if (errorCb) lines.push(calledLine(errorCb));
    if (okCb) lines.push(calledLine(okCb, true));
    lines.push(...itemCount(0));
    if (has(ctx, /validat/) && okCb) {
      lines.push(`// exactly maxSize is accepted`, upload(fileSpec('fits.txt', max)), calledLine(okCb), ...itemCount(1));
    }
    return { variant, lines };
  }
  if (has(ctx, /multiple/) && has(ctx, /not allowed|error|reject/)) {
    const variant = variantWithout(ctx, 'multiple');
    if (!variant || !error || !dropTwo) return null;
    const msg = errorMessage(ctx, error, /multiple/);
    return {
      variant,
      lines: [
        ...dropTwo,
        msg ? `await expect(${loc(ctx, error)}).toHaveText(${msg});` : `await expect(${loc(ctx, error)}).toBeVisible();`,
        ...itemCount(0)
      ]
    };
  }
  if (has(ctx, /multiple/)) {
    const on = variantWith(ctx, 'multiple', v => v === 'true');
    const off = variantWithout(ctx, 'multiple');
    if (!on || !off || !item || !dropTwo) return null;
    return {
      variant: on,
      lines: [
        `// multiple=true: both files are accepted`,
        upload(fileSpec('one.txt', 8), fileSpec('two.txt', 8)),
        ...itemCount(2),
        `// multiple unset: the browser only lets a user pick one file, and`,
        `// two dropped files are rejected`,
        goto(ctx, off),
        `expect(await ${loc(ctx, f.input)}.getAttribute('multiple')).toBeNull();`,
        ...dropTwo,
        ...itemCount(0)
      ]
    };
  }
  if (has(ctx, /\baccept\b/)) {
    const variant = variantWith(ctx, 'accept');
    if (!variant || !refs(f.input.attrs.accept ?? '', 'accept')) return null;
    return {
      variant,
      lines: [
        `// Type filtering is delegated to the browser through the accept attribute.`,
        `await expect(${loc(ctx, f.input)}).toHaveAttribute('accept', await prop<string>(page, 'accept'));`
      ]
    };
  }
  if (error && has(ctx, /error.*clear|clear.*error/)) {
    const variant = variantWithout(ctx, 'multiple');
    if (!variant || !dropTwo) return null;
    return {
      variant,
      lines: [
        ...dropTwo,
        `await expect(${loc(ctx, error)}).toBeVisible();`,
        upload(fileSpec('valid.txt', 8)),
        `await expect(${loc(ctx, error)}).toHaveCount(0);`,
        ...itemCount(1)
      ]
    };
  }
  if (errorCb && has(ctx, new RegExp(`${errorCb.toLowerCase()}|error callback`)) && has(ctx, /validat|fail|invalid/)) {
    const variant = variantWithout(ctx, 'multiple');
    if (!variant || !dropTwo) return null;
    return {
      variant,
      lines: [...dropTwo, calledLine(errorCb), ...(okCb ? [calledLine(okCb, true)] : [])]
    };
  }
  if (has(ctx, /\bempty\b/)) {
    return {
      variant: 'default',
      lines: [
        `await ${loc(ctx, f.input)}.setInputFiles([]);`,
        ...(zone ? [`await expect(${loc(ctx, zone)}).toBeVisible();`] : []),
        ...(error ? [`await expect(${loc(ctx, error)}).toHaveCount(0);`] : []),
        ...(list ? [`await expect(${loc(ctx, list)}).toHaveCount(0);`] : [])
      ]
    };
  }
  if (okCb && ctx.c.includes(okCb.toLowerCase())) {
    return { variant: 'default', lines: [upload(fileSpec('example.txt', 16)), calledLine(okCb)] };
  }
  if (item && has(ctx, /\blist\b|\bname\b|display|\bshows?\b/)) {
    const lines = [upload(fileSpec('example.txt', 16)), ...itemCount(1), `await expect(${loc(ctx, item)}).toContainText('example.txt');`];
    if (list) lines.unshift();
    if (remove && has(ctx, /remove/)) lines.push(`await expect(${loc(ctx, remove)}).toBeVisible();`);
    return { variant: 'default', lines };
  }
  return null;
});

// --- forms ----------------------------------------------------------------------
function formParts(ctx: Ctx) {
  const form = ctx.els.find(e => e.tag === 'form' && e.events.onSubmit);
  if (!form) return null;
  const inputs = ctx.els.filter(e => addressable(e) && ['text', 'email', 'password', 'search', 'tel', 'number'].includes(inputType(e)));
  const submit = ctx.els.find(e => addressable(e) && (attrInner(e.attrs.type) === 'submit'));
  if (!inputs.length || !submit) return null;
  const cb = form.events.onSubmit.callbacks[0] ?? null;
  const error = ctx.els.find(e => addressable(e) && !isDyn(e) && elTokens(e).id.has('error'));
  const fill = (override: Record<number, string> = {}) =>
    inputs.map((e, i) => `await ${loc(ctx, e)}.fill('${esc(override[i] ?? sampleValue(inputType(e)))}');`);
  const submitLine = `await ${loc(ctx, submit)}.click();`;
  return { form, inputs, submit, cb, error, fill, submitLine };
}

rule('form', ctx => {
  const f = formParts(ctx);
  if (!f) return null;
  const { inputs, submit, cb, error, fill, submitLine } = f;

  if (has(ctx, /loading|during submission|while submitting|submitting/)) {
    const loadingProp = propNames(ctx).find(p => /loading|submitting|busy/i.test(p));
    const variant = loadingProp ? variantWith(ctx, loadingProp, v => v === 'true') : null;
    if (!variant || !loadingProp) return null;
    const lines = [...inputs, submit].map(e => `await expect(${loc(ctx, e)}).toBeDisabled();`);
    const label = submit.ownInterpolations.find(e => refs(e, loadingProp));
    const lit = label?.match(/\?\s*'([^']+)'/);
    if (lit && has(ctx, /state|text|label|shows?/)) lines.push(`await expect(${loc(ctx, submit)}).toHaveText('${esc(lit[1])}');`);
    return { variant, lines };
  }
  if (error && has(ctx, /clear/) && has(ctx, /error/)) {
    return {
      variant: 'default',
      lines: [
        submitLine,
        `await expect(${loc(ctx, error)}).toBeVisible();`,
        ...fill(),
        submitLine,
        `await expect(${loc(ctx, error)}).toHaveCount(0);`,
        ...(cb ? [calledLine(cb)] : [])
      ]
    };
  }
  const email = inputs.findIndex(e => inputType(e) === 'email');
  if (email !== -1 && has(ctx, /validat|invalid|format/) && has(ctx, /email|format/)) {
    const field = loc(ctx, inputs[email]);
    return {
      variant: 'default',
      lines: [
        ...fill({ [email]: 'not-an-email' }),
        submitLine,
        `// type="email" makes the browser reject the value before the form's`,
        `// own onSubmit validation runs; either way nothing may be submitted.`,
        `expect(await ${field}.evaluate(e => (e as HTMLInputElement).validity.valid)).toBe(false);`,
        ...(cb ? [calledLine(cb, true)] : [])
      ]
    };
  }
  if (error && has(ctx, /requir/)) {
    const msg = errorMessage(ctx, error, /requir/);
    const expectError = msg ? `await expect(${loc(ctx, error)}).toHaveText(${msg});` : `await expect(${loc(ctx, error)}).toBeVisible();`;
    const lines = [`// all empty`, submitLine, expectError];
    if (has(ctx, /both|all|every/) && inputs.length > 1) {
      inputs.forEach((only, i) => {
        lines.push(`// only ${attrInner(only.attrs['data-testid'])} filled`);
        inputs.forEach(e => lines.push(`await ${loc(ctx, e)}.fill('${e === only ? esc(sampleValue(inputType(e))) : ''}');`));
        lines.push(submitLine, expectError);
      });
    }
    if (cb) lines.push(calledLine(cb, true));
    return { variant: 'default', lines };
  }
  if (error && has(ctx, /error message|displays? error|shows? error/)) {
    const msg = errorMessage(ctx, error, /requir/);
    return {
      variant: 'default',
      lines: [
        submitLine,
        msg ? `await expect(${loc(ctx, error)}).toHaveText(${msg});` : `await expect(${loc(ctx, error)}).toBeVisible();`,
        ...(cb ? [calledLine(cb, true)] : [])
      ]
    };
  }
  if (cb && (ctx.c.includes(cb.toLowerCase()) || has(ctx, /submit|credential/))) {
    const lines = [...fill(), submitLine];
    if (has(ctx, /credential|correct|with the|entered/)) {
      lines.push(
        `expect(await callArgs(page, '${cb}')).toEqual([[${inputs.map(e => `'${esc(sampleValue(inputType(e)))}'`).join(', ')}]]);`
      );
    } else lines.push(calledLine(cb));
    return { variant: 'default', lines };
  }
  return null;
});

// --- search / filter box ----------------------------------------------------------
rule('search-filter', ctx => {
  if (!has(ctx, /search|filter|match/)) return null;
  const input = ctx.els.find(e => addressable(e) && ['text', 'search'].includes(inputType(e)) && e.events.onChange?.setters.length);
  if (!input) return null;
  const coll = ctx.els.find(e => isDyn(e) && e.map && addressable(e) && e.conditions.some(c => /\.length/.test(c)));
  if (!coll) return null;
  const pre = reveal(ctx, input);
  if (pre === null) return null;
  const items = loc(ctx, coll, 'all');
  const box = loc(ctx, input);

  if (has(ctx, /no .*(match|result|found)|nothing matches/)) {
    const empty = ctx.els.find(e => addressable(e) && !isDyn(e) && e.conditions.some(c => /length === 0/.test(c)));
    return {
      variant: 'default',
      lines: [
        ...pre,
        `await ${box}.fill('zzzz-no-such-option');`,
        `await expect(${items}).toHaveCount(0);`,
        ...(empty
          ? [
              empty.ownText.length && ctx.raw.includes(`"${empty.ownText.join(' ')}"`)
                ? `await expect(${loc(ctx, empty)}).toHaveText('${esc(empty.ownText.join(' '))}');`
                : `await expect(${loc(ctx, empty)}).toBeVisible();`
            ]
          : [])
      ]
    };
  }
  const partial = has(ctx, /real.?time|as .*type|each keystroke/);
  return {
    variant: 'default',
    lines: [
      ...pre,
      `const labels = (await ${items}.allTextContents()).map(t => t.trim());`,
      `expect(labels.length).toBeGreaterThan(1);`,
      partial
        ? `const term = labels[labels.length - 1].slice(0, 2);`
        : `const term = labels[labels.length - 1];`,
      partial ? `await ${box}.pressSequentially(term);` : `await ${box}.fill(term);`,
      `const expected = labels.filter(l => l.toLowerCase().includes(term.toLowerCase()));`,
      `await expect(${items}).toHaveText(expected);`
    ]
  };
});

// --- filtering by a prop ------------------------------------------------------------
rule('filter-by-prop', ctx => {
  if (!has(ctx, /filter/)) return null;
  const prop = mentionedProps(ctx).find(p => /filter/i.test(p));
  if (!prop) return null;
  const def = ctx.a.props.find(p => p.name === prop)!;
  const pw = new Set(splitWords(prop).map(canon).filter(w => w !== 'filter'));
  const cell = best(ctx, ctx.els.filter(e => isDyn(e) && e.map), 1.5, pw);
  if (!cell) return null;
  const union = [...def.type.matchAll(/'([^']+)'/g)].map(m => m[1]);
  let values = union.filter(v => new RegExp(`\\b${reEsc(v)}\\b`).test(ctx.c));
  if (!values.length) {
    const v = variantWith(ctx, prop, x => /^['"]/.test(x));
    values = v ? [literalOf(ctx, v, prop)!] : [];
  }
  const fallback = ctx.a.jsx.propDefaults[prop];
  const plan: { value: string; variant: string; unfiltered: boolean }[] = [];
  for (const value of values) {
    const variant = variantWith(ctx, prop, x => x.replace(/^['"]|['"]$/g, '') === value);
    if (variant) plan.push({ value, variant, unfiltered: false });
    else if (fallback === value && variantWithout(ctx, prop)) plan.push({ value, variant: variantWithout(ctx, prop)!, unfiltered: true });
    else return null;
  }
  if (!plan.length) return null;
  const source = ctx.a.props.find(p => /\[\]|Array</.test(p.type) && !p.name.startsWith('on'))?.name;
  const lines = [`const cells = ${loc(ctx, cell, 'all')};`];
  plan.forEach((p, i) => {
    if (i > 0) lines.push(goto(ctx, p.variant));
    if (p.unfiltered && source) {
      lines.push(
        `// ${prop}='${p.value}' (the default) keeps every row`,
        `await expect(cells).toHaveCount((await propList(page, '${source}')).length);`
      );
    } else {
      lines.push(
        `// ${prop}='${p.value}'`,
        `await expect(cells.first()).toBeVisible();`,
        `for (const text of await cells.allTextContents()) expect(text.trim()).toBe('${esc(p.value)}');`
      );
    }
  });
  return { variant: plan[0].variant, lines };
});

// --- row selection ------------------------------------------------------------------
function selectionParts(ctx: Ctx) {
  const all = ctx.els.find(e => inputType(e) === 'checkbox' && !isDyn(e) && addressable(e) && elTokens(e).id.has('all'));
  const each = ctx.els.find(e => inputType(e) === 'checkbox' && isDyn(e) && addressable(e));
  return { all, each };
}

rule('select-all', ctx => {
  if (!has(ctx, /select.?all/) || has(ctx, /delete|bulk/)) return null;
  const { all, each } = selectionParts(ctx);
  if (!all || !each) return null;
  const boxes = loc(ctx, each, 'all');
  return {
    variant: 'default',
    lines: [
      `const boxes = ${boxes};`,
      `const n = await boxes.count();`,
      `expect(n).toBeGreaterThan(1);`,
      `await ${loc(ctx, all)}.check();`,
      `for (let i = 0; i < n; i++) await expect(boxes.nth(i)).toBeChecked();`,
      `await ${loc(ctx, all)}.uncheck();`,
      `for (let i = 0; i < n; i++) await expect(boxes.nth(i)).not.toBeChecked();`
    ]
  };
});

rule('multi-select', ctx => {
  if (!has(ctx, /multi.?select|individual .*checkbox/)) return null;
  const { each } = selectionParts(ctx);
  if (!each) return null;
  return {
    variant: 'default',
    lines: [
      `const boxes = ${loc(ctx, each, 'all')};`,
      `await boxes.nth(0).check();`,
      `await boxes.nth(1).check();`,
      `await expect(boxes.nth(0)).toBeChecked();`,
      `await expect(boxes.nth(1)).toBeChecked();`,
      `await expect(boxes.nth(2)).not.toBeChecked();`
    ]
  };
});

rule('bulk-action', ctx => {
  if (!has(ctx, /bulk|all selected/)) return null;
  const { all, each } = selectionParts(ctx);
  if (!all || !each) return null;
  const btn = best(ctx, ctx.els.filter(e => !isDyn(e) && e.events.onClick?.callbacks.length));
  if (!btn) return null;
  const cb = btn.events.onClick.callbacks[0];
  const prefix = each.testId!.prefix;
  const boxes = loc(ctx, each, 'all');
  return {
    variant: 'default',
    lines: [
      `const boxes = ${boxes};`,
      `expect(await boxes.count()).toBeGreaterThan(2);`,
      `// select two rows, leave the rest unselected`,
      `await boxes.nth(0).check();`,
      `await boxes.nth(1).check();`,
      `const ids = [`,
      `  (await boxes.nth(0).getAttribute('data-testid'))!.slice('${prefix}'.length),`,
      `  (await boxes.nth(1).getAttribute('data-testid'))!.slice('${prefix}'.length)`,
      `];`,
      `await ${loc(ctx, btn)}.click();`,
      `const deleted = (await callArgs(page, '${cb}')).map(args => args[0]);`,
      `expect([...deleted].sort()).toEqual([...ids].sort());`
    ]
  };
});

rule('without-triggering', ctx => {
  const m = ctx.c.match(/without (?:triggering|calling|firing) (on\w+)/);
  if (!m) return null;
  const cb = ctx.a.callbacks.find(c => c.name.toLowerCase() === m[1])?.name;
  if (!cb) return null;
  const rest = new Set([...ctx.w].filter(w => w !== canon(cb)));
  const actor = best(ctx, ctx.els.filter(e => e.events.onChange || e.events.onClick), 1, rest);
  if (!actor) return null;
  const act = inputType(actor) === 'checkbox' ? 'check' : 'click';
  const lines = [`await ${loc(ctx, actor)}.${act}();`, calledLine(cb, true)];
  if (has(ctx, /select/)) {
    let p = actor.parent;
    while (p !== null && !ctx.els[p].classLiterals.some(l => /select/.test(l.cls))) p = ctx.els[p].parent;
    if (p !== null && addressable(ctx.els[p])) {
      const cls = ctx.els[p].classLiterals.find(l => /select/.test(l.cls))!.cls;
      lines.push(`await expect(${loc(ctx, ctx.els[p])}).toHaveClass(/\\b${cls}\\b/);`);
    }
  }
  return { variant: 'default', lines };
});

// --- open / close ---------------------------------------------------------------------
function togglePair(ctx: Ctx): { trigger: JsxElement; panel: JsxElement; action: 'click' | 'hover' } | null {
  const pairs: { trigger: JsxElement; panel: JsxElement; action: 'click' | 'hover'; s: number }[] = [];
  for (const p of ctx.els) {
    if (!addressable(p) || !gatingStates(ctx, p).length) continue;
    if (p.conditions.some(c => /length/.test(c))) continue;
    const t = triggerFor(ctx, p);
    if (!t || t.action === 'type') continue;
    // Only the outermost gated element: skip children of another gated panel.
    const parent = p.parent !== null ? ctx.els[p.parent] : null;
    if (parent && addressable(parent) && gatingStates(ctx, parent).length) continue;
    pairs.push({ trigger: t.el, panel: p, action: t.action, s: score(ctx, p) + score(ctx, t.el) });
  }
  pairs.sort((x, y) => y.s - x.s);
  return pairs[0] ?? null;
}

function mainPanel(ctx: Ctx): JsxElement | null {
  const pair = togglePair(ctx);
  if (pair) return pair.panel;
  if (ctx.a.jsx.earlyReturnNull) {
    const cands = ctx.els.filter(e => addressable(e) && !isDyn(e));
    return best(ctx, cands, 1, new Set(['content', 'panel', 'menu', 'body'])) ?? cands[0] ?? null;
  }
  return null;
}

// --- absence: "a non-dismissible alert does not show a dismiss button" ---------------
const ABSENCE = /\b(does not|doesn't|do not|don't|never|no longer) (show|display|render|appear|contain|have|include)\b|\bis not (rendered|shown|displayed|visible|present)\b|\bnot (rendered|shown|displayed)\b|\b(isn't|aren't|are not) (rendered|shown|displayed)\b/;

rule('absent-when-prop', ctx => {
  if (!ABSENCE.test(ctx.c)) return null;
  const pool = ctx.els.filter(e => addressable(e) && !isDyn(e) && propGates(ctx, e).length);
  const el = best(ctx, pool, 1);
  if (!el) return null;
  const gates = propGates(ctx, el);
  // Absent where the gate fails, present where it holds: the test cannot pass
  // just because the selector matches nothing.
  const negate = gates.map(g => ({ ...g, truthy: !g.truthy }));
  const without = variants(ctx).find(v => satisfies(ctx, v.name, negate.slice(0, 1)));
  const withIt = variants(ctx).find(v => satisfies(ctx, v.name, gates));
  if (!without || !withIt) return null;
  return {
    variant: without.name,
    lines: [
      `await expect(${loc(ctx, el)}).toHaveCount(0);`,
      `// Same selector in a setup that renders it, so the absence above is meaningful.`,
      goto(ctx, withIt.name),
      `await expect(${loc(ctx, el)}).toBeVisible();`
    ]
  };
});

// A component that renders nothing after an action: if (dismissed) return null
rule('removes-self', ctx => {
  if (!has(ctx, /\bremov|no longer (visible|shown|displayed|rendered|on the page)|disappear|goes away|hides? (itself|the \w+)/)) return null;
  const early = ctx.a.jsx.earlyReturnNull;
  if (!early) return null;
  const state = ctx.stateNames.find(st => refs(early, st));
  if (!state) return null;
  const setter = ctx.a.jsx.setters[state];
  const actors = ctx.els.filter(e => addressable(e) && e.events.onClick?.setters.includes(setter));
  const actor = best(ctx, actors, 1) ?? (actors.length === 1 ? actors[0] : null);
  if (!actor) return null;
  const root = ctx.els.find(e => e.parent === null && addressable(e));
  const pre = reveal(ctx, actor);
  if (pre === null) return null;
  return {
    variant: 'default',
    lines: [
      ...pre,
      ...(root ? [`await expect(${loc(ctx, root)}).toBeVisible();`] : []),
      `await ${loc(ctx, actor)}.click();`,
      `// ${ctx.a.name} returns null once ${early}.`,
      `await expect(page.locator('[data-testid="harness-root"]')).toBeEmpty();`
    ]
  };
});

rule('close-action', ctx => {
  if (ABSENCE.test(ctx.c)) return null;
  if (!has(ctx, /\bcloses\b|\bclosing\b|\bclose[sd]? (the |a )?(modal|menu|dialog|dropdown|panel|popup|popover|it)\b|\bdismiss/)) return null;
  if (has(ctx, /\bis (hidden|visible)\b/)) return null;
  const panel = mainPanel(ctx);
  if (!panel) return null;
  const pair = togglePair(ctx);
  const propGated = !pair && !!ctx.a.jsx.earlyReturnNull;
  const negative = has(ctx, /doesn'?t|does not|n't close|not close|without closing|stays open/);
  const pre = pair ? [`await ${loc(ctx, pair.trigger)}.${pair.action}();`, `await expect(${loc(ctx, panel)}).toBeVisible();`] : [];

  let act: string | null = null;
  let actor: JsxElement | null = null;
  if (has(ctx, /outside/)) {
    const state = pair ? gatingStates(ctx, panel)[0] : null;
    if (!state || !ctx.a.jsx.outsideClickSetters.includes(ctx.a.jsx.setters[state])) return null;
    act = [
      `const viewport = page.viewportSize()!;`,
      `await page.mouse.click(viewport.width - 5, viewport.height - 5);`
    ].join('\n');
  } else if (has(ctx, /overlay|background|backdrop/)) {
    actor = ctx.els.find(e => addressable(e) && /overlay|backdrop/.test(e.testId?.raw ?? '')) ?? null;
    if (!actor) return null;
    // Dispatch on the backdrop itself: a positional click could land on
    // the dialog, which stops propagation.
    act = `await ${loc(ctx, actor)}.dispatchEvent('click');`;
  } else if (has(ctx, /inside/)) {
    actor = panel;
    act = `await ${loc(ctx, panel)}.click();`;
  } else if (has(ctx, /option|select/)) {
    actor = ctx.els.find(e => isDyn(e) && e.map && e.events.onClick && gatingStates(ctx, e).length) ?? null;
    if (!actor) return null;
    act = `await ${loc(ctx, actor)}.click();`;
  } else {
    const buttons = ctx.els.filter(e => e.events.onClick && addressable(e) && e !== pair?.trigger);
    actor = best(ctx, buttons, 2, new Set([...ctx.w].filter(w => !['close', 'modal', 'menu'].includes(w)))) ??
      best(ctx, buttons, 3);
    if (!actor) return null;
    act = `await ${loc(ctx, actor)}.click();`;
  }

  const fires = actor ? firesOf(actor) : [];
  const closing = ctx.fx.controlled.find(cb => fires.includes(cb)) ?? null;
  const lines = [...pre];
  const idArg = actor && isDyn(actor) && /\$\{\w+\.id\}$/.test(actor.testId!.raw) && fires.length === 1 && !negative;
  if (idArg) lines.push(`const id = (await ${loc(ctx, actor!)}.getAttribute('data-testid'))!.slice('${actor!.testId!.prefix}'.length);`);
  lines.push(act);
  if (idArg) {
    const p = ctx.a.callbacks.find(c => c.name === fires[0]);
    lines.push(
      `const calls = await callArgs(page, '${fires[0]}');`,
      `expect(calls).toHaveLength(1);`,
      cbParamIsPrimitive(p) ? `expect(calls[0][0]).toBe(id);` : `expect(calls[0][0]).toMatchObject({ id });`
    );
  }
  if (negative) {
    lines.push(`await expect(${loc(ctx, panel)}).toBeVisible();`);
    const closeCbs = ctx.fx.controlled.length ? ctx.fx.controlled : ctx.a.callbacks.map(c => c.name).filter(n => /close|dismiss/i.test(n));
    closeCbs.forEach(cb => lines.push(calledLine(cb, true)));
    return { variant: 'default', lines };
  }
  if (propGated && !closing) return null;
  lines.push(`await expect(${loc(ctx, panel, 'all')}).toHaveCount(0);`);
  const named = mentionedCallbacks(ctx);
  for (const cb of new Set([...named, ...fires])) lines.push(calledLine(cb));
  const without = ctx.c.match(/without (\w+?)ing\b/);
  if (without) {
    const other = ctx.a.callbacks.find(c => c.name.toLowerCase().includes(without[1]));
    if (other) lines.push(calledLine(other.name, true));
  }
  return { variant: 'default', lines };
});

rule('disclosure', ctx => {
  const pair = togglePair(ctx);
  if (!pair) return null;
  if (has(ctx, /icon|arrow|rotat|animat/)) return null;
  if (mentionedCallbacks(ctx).length || has(ctx, /\beach\b|from (the )?\w* ?props?/)) return null;
  const { trigger, panel, action } = pair;
  const t = (n: 'first' | number = 'first') => (isDyn(trigger) ? `${loc(ctx, trigger, 'all')}.${n === 'first' ? 'first()' : `nth(${n})`}` : loc(ctx, trigger));
  const panels = loc(ctx, panel, 'all');
  const expanded = trigger.attrs['aria-expanded'] !== undefined;
  const away = [`const viewport = page.viewportSize()!;`, `await page.mouse.move(viewport.width - 5, viewport.height - 5);`];

  if (action === 'hover') {
    if (has(ctx, /defaults? to \d+/)) return null;
    if (has(ctx, /hidden by default|not visible by default|hidden initially|by default.*hidden/)) {
      return { variant: 'default', lines: [`await expect(${t()}).toBeVisible();`, `await expect(${panels}).toHaveCount(0);`] };
    }
    if (has(ctx, /delay/)) {
      const delayed = variants(ctx)
        .map(v => ({ v: v.name, d: Number(literalOf(ctx, v.name, 'delay') ?? NaN) }))
        .filter(x => x.d > 0)
        .sort((x, y) => y.d - x.d)[0];
      if (!delayed) return null;
      const dflt = Number(ctx.a.jsx.propDefaults.delay ?? NaN);
      const early = delayed.d - 100;
      return {
        variant: delayed.v,
        // install() alone lets fake time keep flowing with real time, so a slow
        // hover under load could let the delay elapse before the first check.
        // Pausing makes only runFor() advance time: deterministic.
        before: [`await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });`],
        lines: [
          `await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'));`,
          `await ${t()}.hover();`,
          `// delay=${delayed.d}ms on a fake clock: hidden at ${early}ms${!isNaN(dflt) && dflt < early ? ` (past the ${dflt}ms default, so the prop is honoured)` : ''}, shown after ${delayed.d}ms`,
          `await page.clock.runFor(${early});`,
          `await expect(${panels}).toHaveCount(0);`,
          `await page.clock.runFor(200);`,
          `await expect(${panels}.first()).toBeVisible();`
        ]
      };
    }
    if (has(ctx, /click/) && has(ctx, /n't|not/)) {
      return {
        variant: 'default',
        lines: [
          `await ${t()}.hover();`,
          `await expect(${panels}.first()).toBeVisible();`,
          `await ${t()}.click();`,
          `await expect(${panels}.first()).toBeVisible();`
        ]
      };
    }
    if (has(ctx, /multiple|repeated|again|several/)) {
      return {
        variant: 'default',
        lines: [
          `for (let round = 0; round < 3; round++) {`,
          `  await ${t()}.hover();`,
          `  await expect(${panels}.first()).toBeVisible();`,
          ...away.map(l => `  ${l}`),
          `  await expect(${panels}).toHaveCount(0);`,
          `}`
        ]
      };
    }
    if (has(ctx, /leave|disappear|hides?\b|away/)) {
      return {
        variant: 'default',
        lines: [`await ${t()}.hover();`, `await expect(${panels}.first()).toBeVisible();`, ...away, `await expect(${panels}).toHaveCount(0);`]
      };
    }
    if (has(ctx, /appear|mouse enter|hover|\bshows?\b|visible on/)) {
      return { variant: 'default', lines: [`await ${t()}.hover();`, `await expect(${panels}.first()).toBeVisible();`] };
    }
    return null;
  }

  if (has(ctx, /single|only one|collapses? (the )?others/)) {
    if (!isDyn(trigger)) return null;
    const multi = propNames(ctx).find(p => /multiple/i.test(p));
    const variant = multi ? variantWithout(ctx, multi) : 'default';
    if (!variant) return null;
    const sameId = /\$\{\w+\.id\}$/.test(trigger.testId!.raw) && /\$\{\w+\.id\}$/.test(panel.testId?.raw ?? '');
    const lines = [`await ${t(0)}.click();`, `await expect(${panels}).toHaveCount(1);`, `await ${t(1)}.click();`, `await expect(${panels}).toHaveCount(1);`];
    if (sameId) {
      lines.push(
        `// the open panel is now the second item's, the first has closed`,
        `const first = (await ${t(0)}.getAttribute('data-testid'))!.slice('${trigger.testId!.prefix}'.length);`,
        `const second = (await ${t(1)}.getAttribute('data-testid'))!.slice('${trigger.testId!.prefix}'.length);`,
        `await expect(page.locator(\`[data-testid="${panel.testId!.prefix}\${second}"]\`)).toBeVisible();`,
        `await expect(page.locator(\`[data-testid="${panel.testId!.prefix}\${first}"]\`)).toHaveCount(0);`
      );
    }
    return { variant, lines };
  }
  if (has(ctx, /multiple/) && has(ctx, /expand|open/)) {
    const multi = propNames(ctx).find(p => /multiple/i.test(p));
    const variant = multi ? variantWith(ctx, multi, v => v === 'true') : null;
    if (!variant || !isDyn(trigger)) return null;
    return { variant, lines: [`await ${t(0)}.click();`, `await ${t(1)}.click();`, `await expect(${panels}).toHaveCount(2);`] };
  }
  if (has(ctx, /by default|when not expanded|initially|not expanded/)) {
    const lines = [`await expect(${loc(ctx, trigger, 'all')}.first()).toBeVisible();`, `await expect(${panels}).toHaveCount(0);`];
    if (expanded) {
      lines.push(
        `const states = await ${loc(ctx, trigger, 'all')}.evaluateAll(els => els.map(e => e.getAttribute('aria-expanded')));`,
        `expect(states.length).toBeGreaterThan(0);`,
        `for (const value of states) expect(value).toBe('false');`
      );
    }
    return { variant: 'default', lines };
  }
  if (has(ctx, /collaps|\bhides?\b|\bhidden\b/)) {
    return {
      variant: 'default',
      lines: [`await ${t()}.click();`, `await expect(${panels}.first()).toBeVisible();`, `await ${t()}.click();`, `await expect(${panels}).toHaveCount(0);`]
    };
  }
  if (has(ctx, /\btoggles?\b/) && !has(ctx, /toggle button/)) {
    const lines = expanded ? [`await expect(${t()}).toHaveAttribute('aria-expanded', 'false');`] : [];
    lines.push(`await ${t()}.click();`, `await expect(${panels}.first()).toBeVisible();`);
    if (expanded) lines.push(`await expect(${t()}).toHaveAttribute('aria-expanded', 'true');`);
    lines.push(`await ${t()}.click();`, `await expect(${panels}).toHaveCount(0);`);
    if (expanded) lines.push(`await expect(${t()}).toHaveAttribute('aria-expanded', 'false');`);
    return { variant: 'default', lines };
  }
  if (has(ctx, /expand|\bopens?\b|reveal/) || (has(ctx, /\bshows?\b/) && score(ctx, panel) + score(ctx, trigger) >= 2)) {
    const lines = [`await expect(${panels}).toHaveCount(0);`, `await ${t()}.click();`, `await expect(${panels}.first()).toBeVisible();`];
    // "shows content": the panel renders the first item's own field
    if (has(ctx, /content|text|body/) && panel.map && ctx.a.props.some(p => p.name === panel.map!.source)) {
      const inside = ctx.els.filter(e => {
        let c: JsxElement | null = e;
        while (c && c !== panel) c = c.parent !== null ? ctx.els[c.parent] : null;
        return c === panel;
      });
      const field = inside.flatMap(e => e.ownInterpolations).map(x => x.match(new RegExp(`^${panel.map!.item}\\.(\\w+)$`))).find(Boolean);
      if (field) {
        lines.push(
          `const ${field[1]}s = await propList<string>(page, '${panel.map.source}', '${field[1]}');`,
          `await expect(${panels}.first()).toHaveText(${field[1]}s[0]);`
        );
      }
    }
    return { variant: 'default', lines };
  }
  return null;
});

// --- collections with a current / selected member ---------------------------------------
interface Marked {
  el: JsxElement;
  attr: string;
  value: string | null;
  /** The mark follows component state (true) or a prop the harness controls. */
  movable: boolean;
}

function markedCollection(ctx: Ctx): Marked | null {
  for (const el of ctx.els) {
    if (!isDyn(el) || !el.map || !addressable(el)) continue;
    for (const attr of ['aria-current', 'aria-selected']) {
      const expr = el.attrs[attr];
      if (!expr) continue;
      const inner = attrInner(expr);
      const lit = inner.match(/\?\s*'([^']+)'/);
      const value = attr === 'aria-selected' ? 'true' : lit ? lit[1] : null;
      const byState = ctx.stateNames.some(s => refs(inner, s)) || /isCurrent|current/i.test(inner) && ctx.stateNames.length > 0;
      const byProp = propNames(ctx).some(p => refs(inner, p));
      const controlled = ctx.fx.controlled.some(cb => firesOf(el).includes(cb));
      return { el, attr, value, movable: byState || (byProp && controlled) };
    }
  }
  return null;
}

function markIndexExpr(ctx: Ctx, m: Marked): string {
  return `markedIndex(page, '${sel(ctx, m.el)}', '${m.attr}'${m.value ? `, '${m.value}'` : ''})`;
}

function laterVariant(ctx: Ctx): string | null {
  for (const n of ['middle', 'second', 'last']) if (variantExists(ctx, n)) return n;
  return null;
}

rule('navigation', ctx => {
  const m = markedCollection(ctx);
  if (!m) return null;
  const items = loc(ctx, m.el, 'all');
  const idx = markIndexExpr(ctx, m);
  const markAttr = `'${m.attr}', '${m.value ?? ''}'`;
  const statics = ctx.els.filter(e => !isDyn(e) && addressable(e) && e.events.onClick);
  const next = statics.find(e => elTokens(e).id.has('next'));
  const prev = statics.find(e => elTokens(e).id.has('prev'));
  const cbs = [...new Set(firesOf(m.el))];

  // "First tab is active by default"
  if (has(ctx, /(first|1st) .*(active|selected|current)|(active|selected|current) by default/) && !mentionedProps(ctx).length) {
    return { variant: 'default', lines: [`await expect(${items}.first()).toBeVisible();`, `expect(await ${idx}).toBe(0);`] };
  }
  // "Can set default active tab via defaultTabId prop"
  const idProp = mentionedProps(ctx).find(p => /id$/i.test(p));
  if (idProp && m.el.testId!.raw.match(/\$\{\w+\.id\}$/)) {
    const variant = variantWith(ctx, idProp, v => /^['"]/.test(v));
    if (!variant) return null;
    return {
      variant,
      lines: [
        `const id = await prop<string>(page, '${idProp}');`,
        `await expect(page.locator(\`[data-testid="${m.el.testId!.prefix}\${id}"]\`)).toHaveAttribute(${markAttr});`
      ]
    };
  }
  // "Supports disableNavigation prop to prevent clicking"
  const blocker = mentionedProps(ctx).find(p => /disable|lock|prevent/i.test(p));
  if (blocker) {
    const variant = variantWith(ctx, blocker, v => v === 'true');
    if (!variant) return null;
    return {
      variant,
      lines: [
        `const before = await ${idx};`,
        `const target = before === 0 ? 1 : 0;`,
        `await ${items}.nth(target).click({ force: true });`,
        `expect(await ${idx}).toBe(before);`,
        ...cbs.map(cb => calledLine(cb, true))
      ]
    };
  }
  if (has(ctx, /disabled .*(cannot|can't|not)|cannot be (clicked|selected)/)) {
    return {
      variant: 'default',
      lines: [
        `const disabled = page.locator('${sel(ctx, m.el)}[disabled]').first();`,
        `await expect(disabled).toBeDisabled();`,
        `await disabled.click({ force: true });`,
        `await expect(disabled).not.toHaveAttribute(${markAttr});`,
        ...cbs.map(cb => calledLine(cb, true))
      ]
    };
  }
  if (has(ctx, /current .*(is )?disabled|clicking current/)) {
    return {
      variant: 'default',
      lines: [`const current = await ${idx};`, `expect(current).toBeGreaterThanOrEqual(0);`, `await expect(${items}.nth(current)).toBeDisabled();`]
    };
  }
  if (has(ctx, /future/) && has(ctx, /disabled/)) {
    return {
      variant: 'default',
      lines: [
        `const current = await ${idx};`,
        `expect(current).toBeGreaterThanOrEqual(0);`,
        `expect(await ${items}.count()).toBeGreaterThan(current + 2);`,
        `await expect(${items}.nth(current + 1)).toBeEnabled();`,
        `await expect(${items}.nth(current + 2)).toBeDisabled();`
      ]
    };
  }
  if (has(ctx, /completed/) && has(ctx, /mark|check|previous/) && !has(ctx, /click/)) {
    const done = ctx.els.find(e => e.map && addressable(e) && e.classLiterals.some(l => l.cls === 'completed'));
    const variant = laterVariant(ctx);
    if (!done || !variant) return null;
    const lines = [
      `const current = await ${idx};`,
      `expect(current).toBeGreaterThan(0);`,
      `for (let i = 0; i < current; i++) await expect(${loc(ctx, done, 'all')}.nth(i)).toHaveClass(/\\bcompleted\\b/);`,
      `await expect(${loc(ctx, done, 'all')}.nth(current)).not.toHaveClass(/\\bcompleted\\b/);`
    ];
    const mark = ctx.els.find(e => e.map && addressable(e) && e.ownInterpolations.some(x => /'[✓✔]'/.test(x)));
    if (mark && has(ctx, /check/)) {
      const ch = mark.ownInterpolations.join('').match(/'([✓✔])'/)![1];
      lines.push(`for (let i = 0; i < current; i++) await expect(${loc(ctx, mark, 'all')}.nth(i)).toHaveText('${ch}');`);
    }
    return { variant, lines };
  }
  if (!m.movable) {
    // The mark depends on a prop nobody updates: navigation can't be
    // observed, only the callback. Leave movement criteria to 'callback'.
    return null;
  }
  if (has(ctx, /\bdisabled\b/)) return null;
  if (next && has(ctx, /\bnext\b|advance|forward/) && score(ctx, next) >= 2) {
    const variant = variantByWord(ctx) && variantByWord(ctx) !== 'last' ? variantByWord(ctx)! : 'default';
    return {
      variant,
      lines: [`const before = await ${idx};`, `expect(before).toBeGreaterThanOrEqual(0);`, `await ${loc(ctx, next)}.click();`, `await expect.poll(() => ${idx}).toBe(before + 1);`]
    };
  }
  if (prev && has(ctx, /\bprev|previous|\bback\b/) && score(ctx, prev) >= 2 && !has(ctx, /completed/)) {
    const variant = laterVariant(ctx);
    if (!variant) return null;
    return {
      variant,
      lines: [`const before = await ${idx};`, `expect(before).toBeGreaterThan(0);`, `await ${loc(ctx, prev)}.click();`, `await expect.poll(() => ${idx}).toBe(before - 1);`]
    };
  }
  if (has(ctx, /completed|back to/) && has(ctx, /click|navigat/)) {
    const variant = laterVariant(ctx);
    if (!variant) return null;
    return {
      variant,
      lines: [`expect(await ${idx}).toBeGreaterThan(0);`, `await ${items}.nth(0).click();`, `await expect(${items}.nth(0)).toHaveAttribute(${markAttr});`]
    };
  }
  if (has(ctx, /content .*(update|change)|(update|change)s? when/)) {
    const panel = ctx.els.find(e => addressable(e) && !e.map && (attrInner(e.attrs.role) === 'tabpanel' || elTokens(e).id.has('panel')));
    if (!panel) return null;
    return {
      variant: 'default',
      lines: [
        `const before = (await ${loc(ctx, panel)}.textContent()) ?? '';`,
        `const target = (await ${idx}) === 0 ? 1 : 0;`,
        `await ${items}.nth(target).click();`,
        `await expect(${loc(ctx, panel)}).not.toHaveText(before);`,
        ...(m.el.attrs['aria-controls']
          ? [
              `// the panel now showing is the one the clicked tab controls`,
              `const controls = await ${items}.nth(target).getAttribute('aria-controls');`,
              `await expect(page.locator(\`[id="\${controls}"]\`)).toBeVisible();`
            ]
          : [])
      ]
    };
  }
  if (has(ctx, /content of (the )?(active|current|selected)/)) {
    return {
      variant: 'default',
      lines: [
        `const current = await ${idx};`,
        `expect(current).toBeGreaterThanOrEqual(0);`,
        `const active = ${items}.nth(current);`,
        `const panelId = await active.getAttribute('aria-controls');`,
        `expect(panelId).toBeTruthy();`,
        `await expect(page.locator(\`[id="\${panelId}"]\`)).toBeVisible();`,
        `await expect(page.locator(\`[id="\${panelId}"]\`)).not.toBeEmpty();`
      ]
    };
  }
  if (has(ctx, /click/) && has(ctx, /activat|navigat|select|go(es)? to/) && !mentionedCallbacks(ctx).length) {
    return {
      variant: 'default',
      lines: [
        `const target = (await ${idx}) === 0 ? 1 : 0;`,
        `await ${items}.nth(target).click();`,
        `await expect(${items}.nth(target)).toHaveAttribute(${markAttr});`
      ]
    };
  }
  return null;
});

// --- aria -------------------------------------------------------------------------
rule('aria', ctx => {
  if (!has(ctx, /aria|\brole|accessible (label|name)|screen.?reader/)) return null;
  const lines: string[] = [];
  let variant = 'default';

  // aria-x="v" on a collection
  const q = ctx.raw.match(/(aria-[a-z]+)\s*=\s*["']([^"']+)["']/i);
  if (q) {
    const attr = q[1].toLowerCase();
    const holders = ctx.els.filter(e => e.attrs[attr] !== undefined && addressable(e));
    const el = best(ctx, holders, 0.5) ?? holders[0];
    if (!el) return null;
    const pre = reveal(ctx, el);
    if (pre === null) return null;
    const s = sel(ctx, el);
    if (isDyn(el) && has(ctx, /inactive|non-?active|other|unselected|not selected/)) {
      lines.push(
        ...pre,
        `const total = await page.locator('${s}').count();`,
        `expect(total).toBeGreaterThan(1);`,
        `await expect(page.locator('${s}[${attr}="${q[2]}"]')).toHaveCount(total - 1);`
      );
    } else if (isDyn(el)) {
      lines.push(...pre, `await expect(page.locator('${s}[${attr}="${q[2]}"]')).toHaveCount(1);`);
    } else lines.push(...pre, `await expect(${loc(ctx, el)}).toHaveAttribute('${attr}', '${q[2]}');`);
    return { variant, lines };
  }

  // role="x" or "ARIA roles (tablist, tab)"
  if (has(ctx, /\brole/)) {
    const roles = [...new Set(ctx.els.filter(e => isLiteralAttr(e.attrs.role)).map(e => attrInner(e.attrs.role)))];
    const named = roles.filter(r => new RegExp(`\\b${r}\\b`).test(ctx.c));
    if (!named.length) return null;
    for (const r of named) {
      const el = ctx.els.find(e => attrInner(e.attrs.role) === r && isLiteralAttr(e.attrs.role))!;
      const pre = reveal(ctx, el);
      if (pre === null) return null;
      lines.push(...pre);
      if (addressable(el) && el.testId) {
        const count = isDyn(el) ? `await ${loc(ctx, el, 'all')}.count()` : '1';
        lines.push(`await expect(page.locator('[role="${r}"]')).toHaveCount(${count});`);
        lines.push(`await expect(${loc(ctx, el)}).toHaveAttribute('role', '${r}');`);
      } else lines.push(`await expect(page.locator('[role="${r}"]').first()).toBeVisible();`);
    }
    return { variant, lines };
  }

  if (has(ctx, /aria-?controls|aria controls/)) {
    const el = ctx.els.find(e => e.attrs['aria-controls'] && addressable(e));
    if (!el) return null;
    const pre = reveal(ctx, el);
    if (pre === null) return null;
    lines.push(...pre);
    const ctl = loc(ctx, el);
    if (el.attrs['aria-expanded'] !== undefined) {
      // A collapsed control may point at a panel that is not rendered; an
      // expanded one must point at a rendered panel.
      lines.push(
        `await ${ctl}.click();`,
        `await expect(${ctl}).toHaveAttribute('aria-expanded', 'true');`,
        `const target = await ${ctl}.getAttribute('aria-controls');`,
        `expect(target).toBeTruthy();`,
        `await expect(page.locator(\`[id="\${target}"]\`)).toBeVisible();`
      );
    } else {
      // Without aria-expanded, every aria-controls reference must resolve to
      // an element in the page (WAI-ARIA IDREF; axe: aria-valid-attr-value).
      lines.push(
        `const targets = await ${loc(ctx, el, 'all')}.evaluateAll(els => els.map(e => e.getAttribute('aria-controls')));`,
        `expect(targets.length).toBeGreaterThan(0);`,
        `for (const target of targets) await expect(page.locator(\`[id="\${target}"]\`), \`aria-controls="\${target}"\`).toHaveCount(1);`
      );
    }
    return { variant, lines };
  }

  // Two-state attribute bound to component state: aria-checked={checked}, aria-pressed={on}
  const twoState = ctx.c.match(/aria-(checked|pressed|selected)/);
  if (twoState) {
    const attr = `aria-${twoState[1]}`;
    const el = ctx.els.find(e => addressable(e) && !isDyn(e) && e.attrs[attr] && !isLiteralAttr(e.attrs[attr]));
    if (!el) return null;
    const expr = attrInner(el.attrs[attr]).replace(/^\{|\}$/g, '').trim();
    const state = ctx.stateNames.find(st => refs(expr, st));
    if (!state) return null;
    const variant = propStateVariant(ctx) ?? 'default';
    const flipper = flipperFor(ctx, state);
    const init = initialBool(ctx, state, variant);
    if (!flipper || !init) return null;
    const truth = evalCond(expr, state, init);
    if (truth === null) return null;
    const pre = reveal(ctx, el);
    if (pre === null) return null;
    return {
      variant,
      lines: [
        ...pre,
        `await expect(${loc(ctx, el)}).toHaveAttribute('${attr}', '${truth}');`,
        `await ${loc(ctx, flipper)}.click();`,
        `await expect(${loc(ctx, el)}).toHaveAttribute('${attr}', '${!truth}');`
      ]
    };
  }

  if (has(ctx, /aria-?expanded/)) {
    const el = ctx.els.find(e => e.attrs['aria-expanded'] && addressable(e) && e.events.onClick);
    if (!el) return null;
    lines.push(`await expect(${loc(ctx, el)}).toHaveAttribute('aria-expanded', 'false');`);
    if (has(ctx, /haspopup/) && isLiteralAttr(el.attrs['aria-haspopup'])) {
      lines.push(`await expect(${loc(ctx, el)}).toHaveAttribute('aria-haspopup', '${attrInner(el.attrs['aria-haspopup'])}');`);
    }
    lines.push(`await ${loc(ctx, el)}.click();`, `await expect(${loc(ctx, el)}).toHaveAttribute('aria-expanded', 'true');`);
    return { variant, lines };
  }

  if (has(ctx, /aria-?label|accessible (label|name)/)) {
    const holders = ctx.els.filter(e => e.attrs['aria-label'] !== undefined && addressable(e));
    const named = allMatching(ctx, holders, 1).filter(e => [...ctx.w].some(w => elTokens(e).id.has(w) && !ctx.compWords.has(w)));
    if (!named.length) return null;
    // 'has an accessible label "Clear search"': assert that exact label.
    const quoted = named.length === 1 && !isDyn(named[0]) ? ctx.raw.match(/["\u201c]([^"\u201d]+)["\u201d]/)?.[1] : undefined;
    for (const el of named) {
      const pre = reveal(ctx, el);
      if (pre === null) return null;
      lines.push(...pre, `await expect(${loc(ctx, el)}).toHaveAttribute('aria-label', ${quoted ? `'${esc(quoted)}'` : '/\\S/'});`);
    }
    return { variant, lines };
  }

  const current = ctx.c.match(/aria-(current|selected)/);
  if (current) {
    const m = markedCollection(ctx);
    if (!m || m.attr !== `aria-${current[1]}`) return null;
    return { variant, lines: [`expect(await ${markIndexExpr(ctx, m)}).toBeGreaterThanOrEqual(0);`] };
  }
  return null;
});

// --- styling ------------------------------------------------------------------------
const STYLE_WORDS: Record<string, string[]> = {
  highlight: ['active', 'selected', 'highlight', 'current'],
  active: ['active', 'current'],
  selected: ['selected'],
  disabled: ['disabled'],
  danger: ['danger', 'error'],
  completed: ['completed'],
  dragging: ['dragging']
};

rule('class-from-prop', ctx => {
  for (const el of ctx.els) {
    for (const part of el.classFromExpr) {
      const prop = ctx.a.props.find(p => p.name === part.expr);
      if (!prop) continue;
      let union = [...prop.type.matchAll(/'([^']+)'/g)].map(m => m[1]);
      if (!union.length && /^\w+$/.test(prop.type.trim())) {
        // A union declared as a type alias in the file: type AlertSeverity = 'info' | ...
        const decl = ctx.a.source.match(new RegExp(`type\\s+${prop.type.trim()}\\s*=\\s*([^;\\n]+)`));
        if (decl) union = [...decl[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
      }
      if (!union.length) continue;
      let values = union.filter(v => new RegExp(`\\b${reEsc(v)}\\b`).test(ctx.c));
      if (!values.length && ctx.c.includes(prop.name.toLowerCase()) && has(ctx, /styl|class|appli/)) values = union;
      if (!values.length) continue;
      if (has(ctx, /default/) && values.length !== 1) continue;
      const def = ctx.a.jsx.propDefaults[prop.name];
      const plan: { variant: string; value: string }[] = [];
      for (const v of values) {
        const variant = variantWith(ctx, prop.name, x => x.replace(/^['"]|['"]$/g, '') === v) ?? (def === v ? variantWithout(ctx, prop.name) : null);
        if (!variant) return null;
        plan.push({ variant, value: v });
      }
      const pre = reveal(ctx, el);
      if (pre === null || !addressable(el)) return null;
      const lines: string[] = [];
      plan.forEach((p, i) => {
        if (i > 0) lines.push(goto(ctx, p.variant));
        lines.push(...pre, `await expect(${loc(ctx, el)}).toHaveClass(/\\b${reEsc(part.prefix + p.value)}\\b/);`);
      });
      return { variant: plan[0].variant, lines };
    }
  }
  return null;
});

rule('class-from-item', ctx => {
  if (!has(ctx, /styl|class/)) return null;
  for (const el of ctx.els) {
    if (!isDyn(el) || !el.map || !addressable(el)) continue;
    const part = el.classFromExpr.find(p => p.expr.startsWith(`${el.map!.item}.`) && el.ownInterpolations.includes(p.expr));
    if (!part || score(ctx, el) < 1.5) continue;
    return {
      variant: 'default',
      lines: [
        `const cells = ${loc(ctx, el, 'all')};`,
        `const n = await cells.count();`,
        `expect(n).toBeGreaterThan(0);`,
        `for (let i = 0; i < n; i++) {`,
        `  const value = ((await cells.nth(i).textContent()) ?? '').trim();`,
        `  await expect(cells.nth(i)).toHaveClass(new RegExp('\\\\b${reEsc(part.prefix)}' + value + '\\\\b'));`,
        `}`
      ]
    };
  }
  return null;
});

// A class named outright: "has the class `toggle-on` when checked and no such class when unchecked"
rule('named-class', ctx => {
  const names = [...ctx.raw.matchAll(/`([\w-]+)`|"([\w-]+)"|'([\w-]+)'/g)].map(m => m[1] ?? m[2] ?? m[3]);
  if (!names.length || !has(ctx, /\bclass\b/)) return null;
  for (const el of ctx.els) {
    if (!addressable(el)) continue;
    const lit = el.classLiterals.find(l => names.includes(l.cls));
    if (!lit) continue;
    const clsRe = `/\\b${reEsc(lit.cls)}\\b/`;
    const pre = reveal(ctx, el);
    if (pre === null) return null;
    const cond = lit.cond.replace(/^!\((.*)\)$/, '!$1');
    const state = ctx.stateNames.find(st => refs(cond, st));
    if (state) {
      const variant = propStateVariant(ctx) ?? 'default';
      const flipper = flipperFor(ctx, state);
      const init = initialBool(ctx, state, variant);
      if (!flipper || !init) return null;
      const truth = evalCond(cond, state, init);
      if (truth === null) return null;
      const t = loc(ctx, el);
      const has1 = (on: boolean) => `await expect(${t})${on ? '' : '.not'}.toHaveClass(${clsRe});`;
      return { variant, lines: [...pre, has1(truth), `await ${loc(ctx, flipper)}.click();`, has1(!truth)] };
    }
    const byProp = propNames(ctx).find(p => refs(cond, p));
    if (byProp && !cond.startsWith('!')) {
      const variant = variantWith(ctx, byProp, v => v !== 'false');
      if (!variant) return null;
      return { variant, lines: [...pre, `await expect(${loc(ctx, el)}).toHaveClass(${clsRe});`] };
    }
    return null;
  }
  return null;
});

rule('conditional-class', ctx => {
  if (!has(ctx, /styl|highlight|\bactive\b|visual|danger|\bred\b|colou?r|completed/)) return null;
  const wanted = new Set<string>();
  for (const w of ctx.w) (STYLE_WORDS[w] ?? []).forEach(x => wanted.add(x));
  if (!wanted.size) return null;

  const cands: { el: JsxElement; cls: string; cond: string; s: number }[] = [];
  for (const el of ctx.els) {
    if (!addressable(el)) continue;
    for (const lit of el.classLiterals) {
      if (lit.cond.startsWith('!(')) continue;
      if (![...wanted].some(w => lit.cls.includes(w))) continue;
      cands.push({ el, cls: lit.cls, cond: lit.cond, s: score(ctx, el) });
    }
  }
  cands.sort((x, y) => y.s - x.s);
  const pick = cands[0];
  if (!pick || pick.s < 1) return null;
  const styleWords = [...Object.keys(STYLE_WORDS), 'styl', 'styling', 'style', 'visual', 'visually', 'red', 'colour', 'color', 'shows', 'show', 'current', 'button'];
  if (uncovered(ctx, [pick.el], styleWords).length) return null;
  const { el, cls, cond } = pick;
  const clsRe = `/\\b${reEsc(cls)}\\b/`;
  const s = sel(ctx, el);

  // Applied when a prop is set, e.g. isDangerous ? 'btn-danger'
  const byProp = propNames(ctx).find(p => refs(cond, p));
  const itemId = el.map && new RegExp(`${el.map.item}\\.id`).test(cond);
  if (byProp && !itemId) {
    const variant = variantWith(ctx, byProp, v => v !== 'false');
    if (!variant) return null;
    const pre = reveal(ctx, el);
    if (pre === null) return null;
    const note = has(ctx, /\bred\b|colou?r|green|blue/)
      ? [`// the colour comes from the ${cls} class; the harness loads no stylesheet, so the class is what is checked`]
      : [];
    return { variant, lines: [...pre, ...note, `await expect(${loc(ctx, el)}).toHaveClass(${clsRe});`] };
  }
  // Applied to the member whose id equals a prop, e.g. selectedId === option.id
  if (byProp && itemId && el.testId?.raw.match(/\$\{\w+\.id\}$/)) {
    const variant = variantWith(ctx, byProp, v => /^['"]/.test(v));
    if (!variant) return null;
    const pre = reveal(ctx, el);
    if (pre === null) return null;
    return {
      variant,
      lines: [
        ...pre,
        `const id = await prop<string>(page, '${byProp}');`,
        `await expect(page.locator(\`[data-testid="${el.testId!.prefix}\${id}"]\`)).toHaveClass(${clsRe});`,
        `await expect(page.locator('${s}.${cls}')).toHaveCount(1);`
      ]
    };
  }
  // Applied to disabled members, e.g. tab.disabled ? 'disabled'
  if (/disabled/.test(cond) && el.attrs.disabled !== undefined) {
    return {
      variant: 'default',
      lines: [
        `const disabled = page.locator('${s}[disabled]');`,
        `expect(await disabled.count()).toBeGreaterThan(0);`,
        `for (let i = 0; i < await disabled.count(); i++) await expect(disabled.nth(i)).toHaveClass(${clsRe});`,
        `await expect(page.locator('${s}:not([disabled])').first()).not.toHaveClass(${clsRe});`
      ]
    };
  }
  // Applied to exactly one member tracking current state
  if (isDyn(el) && (ctx.stateNames.some(st => refs(cond, st)) || /current|index|active/i.test(cond) || propNames(ctx).some(p => refs(cond, p)))) {
    if (cls === 'completed') return null;
    const pre = reveal(ctx, el);
    if (pre === null) return null;
    const m = markedCollection(ctx);
    const aligned = m && (m.el === el || (m.el.map && el.map && m.el.map.source === el.map.source));
    // Use a setup where the current member is not the first one, so "the
    // first item always has the class" cannot pass.
    const variant = aligned ? laterVariant(ctx) ?? 'default' : 'default';
    const lines = [...pre, `await expect(page.locator('${s}.${cls}')).toHaveCount(1);`];
    if (aligned) {
      lines.push(
        `const current = await ${markIndexExpr(ctx, m!)};`,
        variant === 'default' ? `expect(current).toBeGreaterThanOrEqual(0);` : `expect(current).toBeGreaterThan(0);`,
        `await expect(${loc(ctx, el, 'all')}.nth(current)).toHaveClass(${clsRe});`
      );
    }
    return { variant, lines };
  }
  return null;
});

// --- callback polarity -------------------------------------------------------------

/** "does not fire onChange", "doesn't call", "never triggers", "without calling" */
const NEGATED_CALLBACK = /\b(not|never)\s+(be\s+)?(call|fire|trigger|invoke|emit)(s|d|ed|ing)?\b|n't\s+(call|fire|trigger|invoke|emit)|without\s+(call|fir|trigger|invok)/;

function negatesCallback(ctx: Ctx): boolean {
  return NEGATED_CALLBACK.test(ctx.c);
}

/** The variant passes a recording spy for this callback, so "not called" can fail. */
function variantSpies(ctx: Ctx, variant: string, cb: string): boolean {
  return variants(ctx).find(v => v.name === variant)?.props[cb] === 'spy';
}

// --- disabled controls --------------------------------------------------------------
rule('prevent-when-disabled', ctx => {
  if (!has(ctx, /disabled/) || !has(ctx, /prevent|n't (call|trigger|fire)|not (call|trigger|fire)|no .*callback/)) return null;
  const variant = variantWith(ctx, 'disabled', v => v === 'true');
  if (!variant) return null;
  const target = ctx.els.find(e => addressable(e) && e.attrs.disabled !== undefined && firesOf(e).length);
  if (!target) return null;
  const cb = mentionedCallbacks(ctx)[0] ?? firesOf(target)[0];
  return {
    variant,
    lines: [`await expect(${loc(ctx, target)}).toBeDisabled();`, `await ${loc(ctx, target)}.click({ force: true });`, calledLine(cb, true)]
  };
});

/** Text after "when / while / after / once / if / until": the criterion's precondition. */
function precondition(ctx: Ctx): string {
  return ctx.c.match(/\b(?:when|while|after|once|if|until)\b(.*)$/)?.[1]?.trim() ?? '';
}

/** No precondition, or the precondition itself is what the variant sets up. */
function preconditionNamesVariant(ctx: Ctx, variant: string): boolean {
  const pre = precondition(ctx);
  if (!pre) return true;
  // "after clearing", "once the user types": an action, not a fixture state
  if (/^(clearing|clicking|typing|entering|selecting|submitting|opening|closing|toggling|pressing|hovering|dragging|scrolling)\b|\b(user|they|you)\s+\w+s\b/.test(pre) || /^after\b/.test(ctx.c.slice(ctx.c.search(/\b(?:when|while|after|once|if|until)\b/)))) return false;
  // "... even when there is existing text": a second condition nobody set up
  if (/\b(even when|even if|and when|while|with existing|when there is)\b/.test(pre)) return false;
  const v = canon(variant);
  const props = variants(ctx).find(x => x.name === variant)?.props ?? {};
  const set = Object.keys(props).filter(k => props[k] !== 'spy');
  return words(pre).some(w => w === v || set.some(k => words(k).includes(w)));
}

rule('is-disabled', ctx => {
  const cannotClick = /cannot be (clicked|pressed|activated|toggled|selected|changed)/;
  if (!has(ctx, /\bdisabled\b/) || has(ctx, /prevent|can't|styl|future|current/)) return null;
  if (has(ctx, /cannot/) && !has(ctx, cannotClick)) return null;
  const holders = ctx.els.filter(e => e.attrs.disabled !== undefined && addressable(e) && !isDyn(e));
  const el = best(ctx, holders, 2) ?? (holders.length === 1 && has(ctx, /disabled (prop|state)/) ? holders[0] : null);
  if (!el) return null;
  let variant = variantByWord(ctx);
  if (!variant && has(ctx, /disabled (prop|state)|when disabled/)) variant = variantWith(ctx, 'disabled', v => v === 'true');
  variant = variant ?? 'default';
  // "X is disabled when the value reaches the maximum": a fixture chosen for
  // the word "disabled" in the claim does not establish that condition, and
  // would pass while proving nothing about it. Unknown precondition: pending.
  if (!preconditionNamesVariant(ctx, variant) && (variant !== 'default' || /\b(after|once)\b/.test(ctx.c))) return null;
  // Rendered only under some state (a clear button once text is typed): set
  // that state up in this variant, or stay pending if it cannot be.
  const shown = revealIn(ctx, el, variant);
  if (shown === null) return null;
  const lines = [...shown, `await expect(${loc(ctx, el)}).toBeDisabled();`];
  if (has(ctx, cannotClick)) {
    // A forced click on the disabled control must change nothing observable.
    lines.push(`await ${loc(ctx, el)}.click({ force: true });`);
    for (const cb of firesOf(el)) lines.push(calledLine(cb, true));
    if (!firesOf(el).length) return null;
  }
  const pair = togglePair(ctx);
  if (pair && pair.trigger === el && has(ctx, /clos|hidden/)) {
    lines.push(`await ${loc(ctx, el)}.click({ force: true });`, `await expect(${loc(ctx, pair.panel, 'all')}).toHaveCount(0);`);
  }
  return { variant, lines };
});

// --- collections and their items ----------------------------------------------------
function arrayPropFor(ctx: Ctx, el: JsxElement): string | null {
  const props = ctx.a.props.filter(p => /\[\]|Array</.test(p.type));
  if (el.map && props.some(p => p.name === el.map!.source)) return el.map.source;
  // Derived collection (filtered/sorted): accept only when the criterion
  // names the prop explicitly and says the items come from it.
  if (!has(ctx, /from (the )?\w+ ?props?|from props|from \w+ prop/)) return null;
  const named = props.find(p => new RegExp(`\\b${reEsc(p.name.toLowerCase())}\\b`).test(ctx.c));
  return named?.name ?? null;
}

function itemFields(ctx: Ctx): string[] {
  const out = new Set<string>();
  for (const e of ctx.els) {
    if (!e.map) continue;
    for (const x of e.ownInterpolations) {
      const m = x.match(new RegExp(`^${e.map.item}\\.(\\w+)$`));
      if (m) out.add(m[1]);
    }
  }
  return [...out];
}

rule('collection', ctx => {
  const fields = itemFields(ctx).filter(f => ctx.w.has(canon(f)));
  if (!fields.length && !has(ctx, /\beach\b|\ball\b|from (the )?\w* ?props?|multiple|list of|renders .*(items|rows|steps|tabs|options)/)) return null;
  if (has(ctx, /icon|rotat|content type/) || mentionedCallbacks(ctx).length) return null;
  const pool = ctx.els.filter(e => isDyn(e) && e.map && addressable(e));
  const coll = best(ctx, pool, 1.5);
  if (!coll) return null;
  const siblingsAll = ctx.els.filter(e => e.map && coll.map && e.map.source === coll.map.source && addressable(e));
  if (uncovered(ctx, withAncestors(ctx, siblingsAll), [...itemFields(ctx), 'item', 'each', 'multiple', 'list', 'from']).length) return null;
  const pre = reveal(ctx, coll);
  if (pre === null) return null;
  const items = loc(ctx, coll, 'all');
  const lines = [...pre];
  const src = arrayPropFor(ctx, coll);
  if (src && has(ctx, /\ball\b|from|each|multiple/)) {
    lines.push(`const expected = await propList(page, '${src}');`, `await expect(${items}).toHaveCount(expected.length);`);
    if (has(ctx, /multiple/)) lines.push(`expect(expected.length).toBeGreaterThan(1);`);
  } else if (has(ctx, /multiple/)) lines.push(`expect(await ${items}.count()).toBeGreaterThan(1);`);
  else lines.push(`expect(await ${items}.count()).toBeGreaterThan(0);`);

  // Per-item text fields named by the criterion: "with a title", "with labels"
  const siblings = ctx.els.filter(e => e.map && coll.map && e.map.source === coll.map.source);
  for (const w of ctx.w) {
    for (const e of siblings) {
      const field = e.ownInterpolations.find(x => x === `${e.map!.item}.${w}`);
      if (!field) continue;
      // Assert on the nearest addressable element that renders the field.
      let holder: JsxElement | null = e;
      while (holder && !(addressable(holder) && isDyn(holder))) holder = holder.parent !== null ? ctx.els[holder.parent] : null;
      if (!holder || !src || e.map!.source !== src) continue;
      lines.push(
        `const ${w}s = await propList<string>(page, '${src}', '${w}');`,
        `for (let i = 0; i < ${w}s.length; i++) await expect(${loc(ctx, holder, 'all')}.nth(i)).toContainText(${w}s[i]);`
      );
      break;
    }
  }
  // Other per-item parts named by the criterion: "with a toggle button"
  for (const e of siblings) {
    if (e === coll || !addressable(e) || !isDyn(e)) continue;
    const { id, extra } = elTokens(e);
    const hits = [...ctx.w].filter(w => (id.has(w) || extra.has(w)) && !ctx.compWords.has(w) && !elTokens(coll).id.has(w));
    if (hits.length) lines.push(`await expect(${loc(ctx, e, 'all')}).toHaveCount(await ${items}.count());`);
  }
  return { variant: 'default', lines };
});

// --- empty / single variants ----------------------------------------------------------
rule('degenerate-data', ctx => {
  const want = has(ctx, /\bempty\b|no (data|items|rows|options|steps)/) ? 'empty' : has(ctx, /\bsingle\b|one item|one step/) ? 'single' : null;
  if (!want) return null;
  const variant = variants(ctx).find(v => v.name.includes(want))?.name;
  if (!variant) return null;
  const lines: string[] = [];
  const empty = ctx.els.find(e => addressable(e) && !isDyn(e) && elTokens(e).id.has('empty'));
  if (want === 'empty' && empty) {
    const pre = reveal(ctx, empty);
    if (pre === null) return null;
    lines.push(...pre, `await expect(${loc(ctx, empty)}).toBeVisible();`);
  }
  const coll = best(ctx, ctx.els.filter(e => isDyn(e) && e.map && addressable(e) && !e.conditions.length), 1.5) ??
    ctx.els.find(e => isDyn(e) && e.map && addressable(e) && !e.conditions.length);
  if (coll) lines.push(`await expect(${loc(ctx, coll, 'all')}).toHaveCount(${want === 'empty' ? 0 : 1});`);
  const root = ctx.els.find(e => addressable(e) && !e.conditions.length);
  // Rendered without crashing. An empty container has no size, so check it
  // is attached rather than visible.
  if (root) lines.push(`await expect(${loc(ctx, root)}).toBeAttached();`);
  return lines.length ? { variant, lines } : null;
});

// --- rendered values ---------------------------------------------------------------------
rule('selected-value', ctx => {
  if (!has(ctx, /selected/) || !has(ctx, /display|shows?|value/)) return null;
  // const selected = options.find((opt) => opt.id === selectedId);
  const m = ctx.a.source.match(/const\s+(\w+)\s*=\s*(\w+)\.find\(\s*\(?\s*(\w+)\s*\)?\s*=>\s*\3\.id\s*===\s*(\w+)\s*\)/);
  if (!m) return null;
  const [, local, array, , idProp] = m;
  const el = ctx.els.find(e => addressable(e) && e.ownInterpolations.some(x => new RegExp(`\\b${local}\\??\\.(\\w+)`).test(x)));
  if (!el) return null;
  const field = el.ownInterpolations.map(x => x.match(new RegExp(`\\b${local}\\??\\.(\\w+)`))).find(Boolean)![1];
  const variant = variantWith(ctx, idProp, v => /^['"]/.test(v));
  if (!variant) return null;
  const lines = [
    `const id = await prop<string>(page, '${idProp}');`,
    `const ids = await propList<string>(page, '${array}', 'id');`,
    `const ${field}s = await propList<string>(page, '${array}', '${field}');`,
    `await expect(${loc(ctx, el)}).toHaveText(${field}s[ids.indexOf(id)]);`
  ];
  const fallback = propNames(ctx).find(p => ctx.c.includes(p.toLowerCase()) && el.ownInterpolations.some(x => refs(x, p)));
  const without = fallback ? variants(ctx).find(v => v.props[idProp] === undefined && v.props[fallback] !== undefined && !/empty/.test(v.name)) : null;
  if (fallback && without) {
    lines.push(
      `// nothing selected: the ${fallback} is shown instead`,
      goto(ctx, without.name),
      `await expect(${loc(ctx, el)}).toHaveText(await prop<string>(page, '${fallback}'));`
    );
  }
  return { variant, lines };
});

rule('renders-prop', ctx => {
  if (!has(ctx, /display|render|\bshows?\b|\btext\b|label|title|content|customi[sz]|value/)) return null;
  const props = mentionedProps(ctx).filter(p => !ctx.a.callbacks.some(c => c.name === p));
  if (!props.length) return null;
  const holders = ctx.els
    .filter(e => addressable(e) && !unreachable(ctx, e) && props.some(p => e.ownInterpolations.some(x => refs(x, p))))
    .sort((x, y) => props.filter(p => y.ownInterpolations.some(i => refs(i, p))).length - props.filter(p => x.ownInterpolations.some(i => refs(i, p))).length);
  if (!holders.length || uncovered(ctx, withAncestors(ctx, [holders[0]]), ['from', 'button', 'text']).length) return null;
  const lines: string[] = [];
  let variant = 'default';
  for (const p of props) {
    const el = holders.find(e => e.ownInterpolations.some(x => refs(x, p)));
    if (!el) continue;
    const v = variantWith(ctx, p);
    if (!v) return null;
    variant = v;
    const pre = reveal(ctx, el);
    if (pre === null) return null;
    lines.push(...pre);
    const direct = el.ownInterpolations.includes(p);
    const value = literalOf(ctx, v, p);
    if (value === null) {
      lines.push(`await expect(${loc(ctx, el)}).toBeVisible();`, `await expect(${loc(ctx, el)}).not.toBeEmpty();`);
    } else if (direct) {
      lines.push(`await expect(${loc(ctx, el)}).toContainText(String(await prop(page, '${p}')));`);
    } else {
      // p is one operand of a larger expression (e.g. selected?.label || placeholder)
      lines.push(`await expect(${loc(ctx, el)}).toContainText(String(await prop(page, '${p}')));`);
    }
  }
  return lines.length ? { variant, lines } : null;
});

rule('present', ctx => {
  if (!has(ctx, /render|display|\bshows?\b|visible|present|contain/)) return null;
  if (has(ctx, /icon|rotat|animat|format|locale|sort|centered|ellipsis|maximum/)) return null;
  // "X is disabled when it is visible": a claim about state, which visibility does not prove.
  if (has(ctx, /\b(disabled|enabled|checked|unchecked|selected|focused)\b/)) return null;
  const found = allMatching(ctx, ctx.els, 2).filter(e => !unreachable(ctx, e)).filter(e => {
    const { id } = elTokens(e);
    return [...ctx.w].some(w => id.has(w) && !ctx.compWords.has(w));
  });
  if (!found.length) return null;
  // Keep only the best-scoring elements, and every criterion noun must be
  // accounted for by one of them; otherwise the claim is about something
  // this test would not check.
  const top = Math.max(...found.map(e => score(ctx, e)));
  const chosen = found.filter(e => score(ctx, e) >= top - 1).slice(0, 4);
  if (uncovered(ctx, chosen, ['input', 'item', 'number']).length) return null;
  const lines: string[] = [];
  const seen = new Set<string>();
  for (const el of chosen) {
    if (seen.has(sel(ctx, el))) continue;
    seen.add(sel(ctx, el));
    const pre = reveal(ctx, el);
    if (pre === null) return null;
    lines.push(...pre, `await expect(${isDyn(el) ? loc(ctx, el, 'all') + '.first()' : loc(ctx, el)}).toBeVisible();`);
  }
  return { variant: 'default', lines };
});

// --- callbacks ------------------------------------------------------------------------
rule('callback', ctx => {
  const named = mentionedCallbacks(ctx);
  if (!named.length && !(has(ctx, /callback|handler/) && ctx.a.callbacks.length === 1)) return null;
  const cb = named[0] ?? ctx.a.callbacks[0].name;
  if (negatesCallback(ctx) || has(ctx, /without/)) return null;
  // "Pressing Enter …": a key press, not a click or typing (rule key-callback)
  if (has(ctx, /\bpress(es|ing)?\b.*\b(enter|escape|esc|space|tab|arrow\w*)\b/)) return null;
  // The event we will perform (click, or typing for text fields) must be the one that fires it.
  const firing = ctx.els.filter(
    e => addressable(e) && (!!e.events.onClick?.callbacks.includes(cb) || !!e.events.onChange?.callbacks.includes(cb))
  );
  if (!firing.length) return null;
  const rest = new Set([...ctx.w].filter(w => !splitWords(cb).map(canon).includes(w)));
  for (const w of [...rest]) if (/ing$/.test(w) && w.length > 5) rest.add(w.slice(0, -3));
  const target = best(ctx, firing, 1, rest) ?? firing.find(e => !e.attrs.disabled) ?? firing[0];
  // A single control must be provably enabled in the fixture; for a list,
  // the :not([disabled]) selector below already picks an enabled member.
  if (!isDyn(target) && !enabledInVariant(ctx, target, 'default')) return null;
  const pre = reveal(ctx, target);
  if (pre === null) return null;

  const t = `page.locator('${sel(ctx, target)}:not([disabled])')${isDyn(target) ? '.first()' : ''}`;
  const lines = [...pre];
  const typed = target.tag === 'textarea' || (target.tag === 'input' && !/checkbox|radio|file|submit|button/.test(inputType(target)));
  if (inputType(target) === 'checkbox') lines.push(`await ${t}.check();`);
  else if (typed) {
    // Text fields fire their callbacks on input, not on click.
    if (!target.events.onChange && !target.events.onInput) return null;
    lines.push(`await ${t}.pressSequentially('abc');`);
    if (has(ctx, /\b(updates|shows|displays)\b.*\b(value|text)\b/)) lines.push(`await expect(${t}).toHaveValue('abc');`);
    if (has(ctx, /every keystroke|each keystroke|each character|every character/)) {
      lines.push(`expect((await callNames(page)).filter(n => n === '${cb}')).toHaveLength(3);`);
    }
    if (has(ctx, /with (the )?(current|new|typed|entered|updated) (value|text)/)) {
      // each call carries the field's value at that moment
      lines.push(`expect((await callArgs(page, '${cb}')).map(a => a[0])).toEqual(${has(ctx, /every keystroke|each keystroke|each character|every character/) ? `['a', 'ab', 'abc']` : `expect.arrayContaining(['abc'])`});`);
    }
  } else {
    // "… with the current input value": the click handler passes the text
    // state (onSearch?.(value)); type something first, then check the argument.
    const tm = has(ctx, /\bwith (the )?(current|typed|entered)( input| search)? (value|text|query)\b/) ? textModel(ctx) : null;
    const passes =
      tm && target !== tm.field && target.events.onClick &&
      new RegExp(`\\b${reEsc(cb)}\\s*(\\?\\.)?\\(\\s*${reEsc(tm.state)}\\s*\\)`).test(handlerText(ctx.a.source, target.events.onClick.expr));
    if (passes && enabledInVariant(ctx, tm!.field, 'default') && startsEmpty(ctx, tm!, 'default')) {
      lines.push(typeInto(ctx, tm!.field, 'abc'), `await ${t}.click();`, `expect(await callArgs(page, '${cb}')).toEqual([['abc']]);`);
      return { variant: 'default', lines };
    }
    lines.push(`await ${t}.click();`);
  }

  const idArg = /\bwith (the )?(\w+ )?(id|data|row|option|item|selected)\b/.test(ctx.c) && isDyn(target) && /\$\{\w+\.id\}$/.test(target.testId!.raw);
  if (idArg) {
    const p = ctx.a.callbacks.find(c => c.name === cb);
    lines.splice(
      pre.length,
      0,
      `const id = (await ${t}.getAttribute('data-testid'))!.slice('${target.testId!.prefix}'.length);`
    );
    lines.push(`const calls = await callArgs(page, '${cb}');`, `expect(calls).toHaveLength(1);`);
    lines.push(cbParamIsPrimitive(p) ? `expect(calls[0][0]).toBe(id);` : `expect(calls[0][0]).toMatchObject({ id });`);
  } else lines.push(calledLine(cb));
  return { variant: 'default', lines };
});

const ORDER = [
  'render-when-prop', 'unique-testids', 'keyboard-toggle', 'columns', 'aria', 'search-filter', 'quoted-text',
  'file-upload', 'form', 'filter-by-prop', 'select-all', 'multi-select', 'bulk-action', 'without-triggering',
  'prevent-when-disabled', 'is-disabled', 'close-action', 'disclosure', 'navigation', 'class-from-prop',
  'class-from-item', 'conditional-class', 'collection', 'degenerate-data', 'selected-value', 'renders-prop',
  'present', 'callback'
];
rules.sort((x, y) => ORDER.indexOf(x[0]) - ORDER.indexOf(y[0]));

// ---------------------------------------------------------------------------
// entry point
// ---------------------------------------------------------------------------

/**
 * Turn one acceptance criterion into a real Playwright assertion.
 *
 * Returns null when no rule can produce an assertion of the specific claim.
 * The caller MUST then emit test.fixme() rather than an empty test body.
 */
// Registered last: a fallback for blocking props the specific rules do not cover.
// A boolean prop that makes the handler bail out: if (readOnly || disabled) return;
rule('prevent-when-blocked', ctx => {
  if (!negatesCallback(ctx) && !has(ctx, /cannot be (clicked|changed|selected|edited)|prevent/)) return null;
  const blockers = mentionedProps(ctx).filter(p => {
    const def = ctx.a.props.find(x => x.name === p);
    return def && /boolean/.test(def.type) && new RegExp(`if\\s*\\([^)]*\\b${reEsc(p)}\\b[^)]*\\)\\s*return\\b`).test(ctx.a.source);
  });
  if (blockers.length !== 1) return null;
  const blocker = blockers[0];
  const cb = mentionedCallbacks(ctx)[0] ?? (ctx.a.callbacks.length === 1 ? ctx.a.callbacks[0].name : null);
  if (!cb) return null;
  const variant = variantWith(ctx, blocker, v => v === 'true');
  // Without a recording spy in that variant, "not called" could never fail.
  if (!variant || !variantSpies(ctx, variant, cb)) return null;
  if (!preconditionNamesVariant(ctx, variant)) return null;
  const firing = ctx.els.filter(e => addressable(e) && firesOf(e).includes(cb));
  // The element the criterion names ("the textarea cannot be edited"), not
  // just any element that happens to fire the callback.
  const target = best(ctx, firing, 1, new Set([...ctx.w].filter(w => !ctx.compWords.has(w))));
  if (!target) return null;
  const pre = reveal(ctx, target);
  if (pre === null) return null;
  const t = isDyn(target) ? `${loc(ctx, target, 'all')}.first()` : loc(ctx, target);
  const typed = target.tag === 'textarea' || (target.tag === 'input' && !/checkbox|radio|file|submit|button/.test(inputType(target)));
  const act = typed
    ? `await ${t}.pressSequentially('abc').catch(() => {}); // a disabled field refuses input`
    : target.events.onClick
      ? `await ${t}.click({ force: true });`
      : null;
  if (!act) return null;
  return { variant, lines: [...pre, act, calledLine(cb, true)] };
});

// --- numeric state: counters, quantity pickers, steppers -----------------------------
//
// A state variable rendered on its own ({count}) and changed by buttons whose
// handlers compute `count + step` / `count - step`. Tests read the displayed
// number before acting and assert the exact arithmetic the source performs,
// with steps and bounds taken from the fixture (or the prop default).

interface NumButton {
  el: JsxElement;
  dir: 1 | -1;
  step: string; // expression after the operator: a literal or a prop name
}

interface NumModel {
  state: string;
  display: JsxElement;
  buttons: NumButton[];
  others: JsxElement[]; // clickable, set the state, no arithmetic (reset, clear)
}

/** Body text of a handler expression, with the local functions it calls inlined. */
function handlerText(src: string, expr: string, depth = 0): string {
  let out = expr;
  if (depth > 3) return out;
  for (const name of new Set(expr.match(/\b[a-z_$][\w$]*/gi) ?? [])) {
    const m = new RegExp(`\\bconst\\s+${reEsc(name)}\\s*=\\s*(?:useCallback\\()?\\s*\\([^)]*\\)\\s*(?::[^=]+)?=>\\s*\\{|\\bfunction\\s+${reEsc(name)}\\s*\\([^)]*\\)[^{]*\\{`).exec(src);
    if (!m) continue;
    let i = m.index + m[0].length;
    let d = 1;
    const start = i;
    while (i < src.length && d > 0) {
      if (src[i] === '{') d++;
      else if (src[i] === '}') d--;
      i++;
    }
    out += '\n' + handlerText(src, src.slice(start, i - 1), depth + 1);
  }
  return out;
}

function numModel(ctx: Ctx): NumModel | null {
  for (const state of ctx.stateNames) {
    const setter = ctx.a.jsx.setters[state];
    const display = ctx.els.find(
      e => addressable(e) && !isDyn(e) && e.ownInterpolations.length === 1 && e.ownInterpolations[0].trim() === state
    );
    if (!display) continue;
    const buttons: NumButton[] = [];
    const others: JsxElement[] = [];
    for (const el of ctx.els) {
      const ev = el.events.onClick;
      if (!ev || !addressable(el) || isDyn(el) || !ev.setters.includes(setter)) continue;
      const body = handlerText(ctx.a.source, ev.expr);
      const m = body.match(new RegExp(`\\b${reEsc(state)}\\s*([+-])\\s*([\\w.]+)`));
      if (m) buttons.push({ el, dir: m[1] === '+' ? 1 : -1, step: m[2] });
      else others.push(el);
    }
    if (buttons.length) return { state, display, buttons, others };
  }
  return null;
}

/** Numeric value of a literal or a prop in a variant (fixture value, else the prop default). */
function numIn(ctx: Ctx, variant: string, expr: string): number | null {
  if (/^-?\d+(\.\d+)?$/.test(expr)) return Number(expr);
  const aliases = ctx.a.jsx.propAliases ?? {};
  const prop = aliases[expr] ?? expr;
  if (!propNames(ctx).includes(prop)) return null;
  const raw = variants(ctx).find(v => v.name === variant)?.props[prop] ?? ctx.a.jsx.propDefaults[expr] ?? ctx.a.jsx.propDefaults[prop];
  return raw !== undefined && /^-?\d+(\.\d+)?$/.test(raw) ? Number(raw) : null;
}

/** The prop that bounds the value from above (+1) or below (-1): max / maxValue / upperLimit… */
function boundProp(ctx: Ctx, dir: 1 | -1): string | null {
  const re = dir === 1 ? /^(max|maximum|upper|ceil)/i : /^(min|minimum|lower|floor)/i;
  return propNames(ctx).find(p => re.test(p) && !/length|width|height/i.test(p)) ?? null;
}

/** A prop that sets the starting value: initialValue, defaultValue, startAt… */
function initialProp(ctx: Ctx): string | null {
  return propNames(ctx).find(p => /^(initial|default|start)/i.test(p) && !/open|checked|tab|index/i.test(p)) ?? null;
}

const UP = /\b(increment(s|ing|ed)?|increase(s|d)?|increasing|plus|go(es)? up|add(s|ing)? one|raise(s|d)?)\b/;
const DOWN = /\b(decrement(s|ing|ed)?|decrease(s|d)?|decreasing|minus|go(es)? down|subtract(s|ing)?|lower(s|ed)?)\b/;

function dirOf(ctx: Ctx): 1 | -1 | null {
  const up = UP.test(ctx.c);
  const down = DOWN.test(ctx.c);
  return up === down ? null : up ? 1 : -1;
}

function numButton(ctx: Ctx, m: NumModel, dir: 1 | -1): NumButton | null {
  const pool = m.buttons.filter(b => b.dir === dir);
  if (pool.length === 1) return pool[0];
  const el = best(ctx, pool.map(b => b.el), 1);
  return pool.find(b => b.el === el) ?? null;
}

/** Variants that render the control usable: not disabled. */
function liveVariants(ctx: Ctx): VariantInfo[] {
  return variants(ctx).filter(v => v.props.disabled !== 'true' && v.props.readOnly !== 'true');
}

/**
 * Lines that make `btn` clickable when its disabled state depends on the
 * value (a decrement button at the minimum): step the other way once.
 */
function unblock(ctx: Ctx, m: NumModel, b: NumButton): string[] {
  const raw = b.el.attrs.disabled;
  if (raw === undefined || isLiteralAttr(raw)) return [];
  const other = m.buttons.find(x => x.dir !== b.dir);
  if (!other) return [];
  return [`if (await ${loc(ctx, b.el)}.isDisabled()) await ${loc(ctx, other.el)}.click();`];
}

const readNum = (ctx: Ctx, m: NumModel) => `Number(await ${loc(ctx, m.display)}.textContent())`;

rule('numeric-callback', ctx => {
  if (!has(ctx, /\b(call|calls|called|fire|fires|trigger|triggers|invoke|invokes)\b/) || negatesCallback(ctx)) return null;
  if (!has(ctx, /\b(new|updated|next|resulting|current) (value|count|number|quantity)\b/)) return null;
  const m = numModel(ctx);
  const dir = dirOf(ctx);
  if (!m || !dir) return null;
  const b = numButton(ctx, m, dir);
  if (!b) return null;
  const cb = mentionedCallbacks(ctx)[0] ?? firesOf(b.el)[0];
  if (!cb || !firesOf(b.el).includes(cb)) return null;
  const variant = liveVariants(ctx).find(v => v.name === 'default' && variantSpies(ctx, v.name, cb))?.name
    ?? liveVariants(ctx).find(v => variantSpies(ctx, v.name, cb))?.name;
  if (!variant) return null;
  const step = numIn(ctx, variant, b.step);
  if (step === null) return null;
  return {
    variant,
    lines: [
      ...unblock(ctx, m, b),
      `const calls = (await callArgs(page, '${cb}')).length;`,
      `const before = ${readNum(ctx, m)};`,
      `await ${loc(ctx, b.el)}.click();`,
      `const after = await callArgs(page, '${cb}');`,
      `expect(after).toHaveLength(calls + 1);`,
      `expect(after[after.length - 1]).toEqual([before ${dir === 1 ? '+' : '-'} ${step}]);`
    ]
  };
});

rule('numeric-step', ctx => {
  if (has(ctx, /\b(call|calls|fire|fires|disabled|never|reset|initial|maximum|minimum)\b/)) return null;
  if (!has(ctx, /\b(value|count|number|quantity|total|amount|by)\b/)) return null;
  const m = numModel(ctx);
  const dir = dirOf(ctx);
  if (!m || !dir) return null;
  const b = numButton(ctx, m, dir);
  if (!b) return null;
  // "by one step": run it where the step prop is set to something other than
  // its default, so a hard-coded +1 cannot pass.
  const stepProp = (ctx.a.jsx.propAliases ?? {})[b.step] ?? b.step;
  const custom = has(ctx, /\bstep\b/) && propNames(ctx).includes(stepProp)
    ? liveVariants(ctx).find(v => v.props[stepProp] !== undefined && v.props[stepProp] !== ctx.a.jsx.propDefaults[b.step])?.name
    : undefined;
  const variant = custom ?? 'default';
  const step = numIn(ctx, variant, b.step);
  if (step === null) return null;
  return {
    variant,
    lines: [
      ...unblock(ctx, m, b),
      `const before = ${readNum(ctx, m)};`,
      `await ${loc(ctx, b.el)}.click();`,
      `await expect(${loc(ctx, m.display)}).toHaveText(String(before ${dir === 1 ? '+' : '-'} ${step}));`
    ]
  };
});

rule('numeric-boundary', ctx => {
  if (!has(ctx, /\bdisabled\b/) || !has(ctx, /\b(reach|reaches|reached|at|hits?)\b/)) return null;
  const side: 1 | -1 | null = has(ctx, /\b(max|maximum|upper|highest)\b/) ? 1 : has(ctx, /\b(min|minimum|lower|lowest)\b/) ? -1 : null;
  const m = numModel(ctx);
  if (!m || !side) return null;
  const named = dirOf(ctx);
  if (named && named !== side) return null; // "the increment button … minimum": not what we can check
  const b = numButton(ctx, m, side);
  const bound = boundProp(ctx, side);
  if (!b || !bound || b.el.attrs.disabled === undefined) return null;
  // Start away from the bound when a fixture allows it, so the button has to
  // become disabled rather than start that way.
  const init = initialProp(ctx);
  const variant =
    (init && liveVariants(ctx).find(v => {
      const i = numIn(ctx, v.name, init);
      const lim = numIn(ctx, v.name, bound);
      return i !== null && lim !== null && i !== lim && v.props[init] !== undefined;
    })?.name) || 'default';
  const lim = numIn(ctx, variant, bound);
  const step = numIn(ctx, variant, b.step);
  if (lim === null || step === null) return null;
  const start = init ? numIn(ctx, variant, init) : null;
  const exact = start !== null && Math.abs(lim - start) % step === 0;
  const btn = loc(ctx, b.el);
  return {
    variant,
    lines: [
      `for (let i = 0; i < 50 && (await ${btn}.isEnabled()); i++) await ${btn}.click();`,
      `await expect(${btn}).toBeDisabled();`,
      exact
        ? `await expect(${loc(ctx, m.display)}).toHaveText('${lim}');`
        : `expect(${readNum(ctx, m)}).${side === 1 ? 'toBeGreaterThanOrEqual' : 'toBeLessThanOrEqual'}(${lim});`
    ]
  };
});

rule('numeric-clamp', ctx => {
  if (!has(ctx, /\b(never|always|cannot|can't|not (go|exceed))\b|within/)) return null;
  const above = has(ctx, /\b(above|over|exceed|exceeds|greater than|higher than)\b.*\b(max|maximum)\b|\bwithin\b/);
  const below = has(ctx, /\b(below|under|less than|lower than)\b.*\b(min|minimum)\b|\bwithin\b/);
  const m = numModel(ctx);
  if (!m || (!above && !below)) return null;
  const sides = ([1, -1] as const).filter(s => (s === 1 ? above : below));
  const parts = sides.map(s => ({ s, b: numButton(ctx, m, s), bound: boundProp(ctx, s) }));
  if (parts.some(p => !p.b || !p.bound)) return null;
  // Boundary-value analysis: prefer a fixture whose step does not divide the
  // range, where "one more step" would overshoot unless the code clamps.
  const lo = boundProp(ctx, -1);
  const hi = boundProp(ctx, 1);
  const overshoots = (v: string) => {
    const st = numIn(ctx, v, parts[0].b!.step);
    const a = lo ? numIn(ctx, v, lo) : null;
    const z = hi ? numIn(ctx, v, hi) : null;
    return st !== null && a !== null && z !== null && st > 0 && (z - a) % st !== 0;
  };
  const variant = liveVariants(ctx).find(v => overshoots(v.name))?.name ?? 'default';
  const lines: string[] = [];
  for (const p of parts) {
    const lim = numIn(ctx, variant, p.bound!);
    if (lim === null) return null;
    const btn = loc(ctx, p.b!.el);
    lines.push(
      `for (let i = 0; i < 50 && (await ${btn}.isEnabled()); i++) {`,
      `  await ${btn}.click();`,
      `  expect(${readNum(ctx, m)}).${p.s === 1 ? 'toBeLessThanOrEqual' : 'toBeGreaterThanOrEqual'}(${lim});`,
      `}`,
      `expect(${readNum(ctx, m)}).${p.s === 1 ? 'toBeLessThanOrEqual' : 'toBeGreaterThanOrEqual'}(${lim});`
    );
  }
  return { variant, lines };
});

rule('numeric-reset', ctx => {
  if (!has(ctx, /\b(reset|resets|restore|restores)\b/) || !has(ctx, /\b(initial|original|starting|default)\b/)) return null;
  const m = numModel(ctx);
  if (!m) return null;
  const r = best(ctx, m.others, 1);
  if (!r) return null;
  const init = initialProp(ctx);
  // A fixture with a non-zero start distinguishes "back to the initial value" from "back to 0".
  const variant =
    (init && liveVariants(ctx).find(v => v.props[init] !== undefined && numIn(ctx, v.name, init) !== 0)?.name) || 'default';
  const up = m.buttons.find(b => b.dir === 1);
  const down = m.buttons.find(b => b.dir === -1);
  const move = up && down
    ? `if (await ${loc(ctx, up.el)}.isEnabled()) await ${loc(ctx, up.el)}.click(); else await ${loc(ctx, down.el)}.click();`
    : `await ${loc(ctx, (up ?? down)!.el)}.click();`;
  const start = init ? numIn(ctx, variant, init) : null;
  return {
    variant,
    lines: [
      ...(start !== null ? [`await expect(${loc(ctx, m.display)}).toHaveText('${start}');`] : []),
      `const initial = (await ${loc(ctx, m.display)}.textContent()) ?? '';`,
      move,
      `await expect(${loc(ctx, m.display)}).not.toHaveText(initial);`,
      `await ${loc(ctx, r)}.click();`,
      `await expect(${loc(ctx, m.display)}).toHaveText(initial);`
    ]
  };
});

rule('numeric-initial', ctx => {
  if (!has(ctx, /\b(initial|starting|default)\b/) || !has(ctx, /\b(display|displays|show|shows|render|renders)\b/) || has(ctx, /reset|restore/)) return null;
  const m = numModel(ctx);
  const init = initialProp(ctx);
  if (!m || !init) return null;
  const lo = boundProp(ctx, -1);
  const hi = boundProp(ctx, 1);
  const v = liveVariants(ctx).find(x => {
    if (x.props[init] === undefined) return false;
    const i = numIn(ctx, x.name, init);
    const a = lo ? numIn(ctx, x.name, lo) : null;
    const z = hi ? numIn(ctx, x.name, hi) : null;
    return i !== null && i !== 0 && (a === null || i >= a) && (z === null || i <= z);
  });
  if (!v) return null;
  return { variant: v.name, lines: [`await expect(${loc(ctx, m.display)}).toHaveText('${numIn(ctx, v.name, init)}');`] };
});

rule('numeric-frozen', ctx => {
  if (!has(ctx, /\bdisabled\b/) || !has(ctx, /\b(none|no|any|all|every)\b.*\b(buttons?|controls?)\b/)) return null;
  const m = numModel(ctx);
  if (!m) return null;
  const variant = variantWith(ctx, 'disabled', v => v === 'true');
  if (!variant) return null;
  const clickable = [...m.buttons.map(b => b.el), ...m.others];
  const cbs = [...new Set(clickable.flatMap(firesOf))].filter(cb => variantSpies(ctx, variant, cb));
  const lines = [`const initial = (await ${loc(ctx, m.display)}.textContent()) ?? '';`];
  for (const el of clickable) {
    lines.push(`await expect(${loc(ctx, el)}).toBeDisabled();`, `await ${loc(ctx, el)}.click({ force: true });`);
  }
  lines.push(`await expect(${loc(ctx, m.display)}).toHaveText(initial);`, ...cbs.map(cb => calledLine(cb, true)));
  return { variant, lines };
});

// --- text fields with a length limit: counters, clear buttons -------------------------
//
// A text state bound to a textarea/input (value={text}), a limit derived as
// `const remaining = limit - text.length`, optionally a counter that renders
// it, an at-limit flag (`text.length >= limit`) driving a class, and a clear
// button whose handler sets the text to ''. Tests type real characters and
// compare against the counter text rebuilt from the source template.

interface TextModel {
  state: string;
  field: JsxElement;
  limit: string | null; // prop holding the length limit, if any
  counter: JsxElement | null;
  template: string | null; // e.g. "{remaining}/{maxLength}"
  remaining: string | null; // local = limit - state.length
  atLimit: string | null; // local = state.length >= limit
  clear: JsxElement | null;
  initial: string | null; // prop the initial text comes from
}

function textModel(ctx: Ctx): TextModel | null {
  const src = ctx.a.source;
  for (const state of ctx.stateNames) {
    const setter = ctx.a.jsx.setters[state];
    const field = ctx.els.find(
      e =>
        (e.tag === 'textarea' || (e.tag === 'input' && !/checkbox|radio|file|submit|button|range|number/.test(inputType(e)))) &&
        addressable(e) &&
        !isDyn(e) &&
        attrInner(e.attrs.value ?? '').replace(/^\{|\}$/g, '').trim() === state
    );
    if (!field) continue;
    const rem = new RegExp(`const\\s+(\\w+)\\s*=\\s*(\\w+)\\s*-\\s*${reEsc(state)}\\.length\\b`).exec(src);
    const lim = new RegExp(`const\\s+(\\w+)\\s*=\\s*${reEsc(state)}\\.length\\s*>=?\\s*(\\w+)`).exec(src);
    let limit = rem?.[2] ?? lim?.[2] ?? null;
    if (limit && !propNames(ctx).includes((ctx.a.jsx.propAliases ?? {})[limit] ?? limit)) limit = null;
    // The field must actually be driven by the state: its onChange sets it.
    if (!field.events.onChange?.setters.includes(setter)) continue;
    const remaining = rem?.[1] ?? null;
    const counter = remaining ? ctx.els.find(e => addressable(e) && !isDyn(e) && e.ownInterpolations.includes(remaining)) ?? null : null;
    let template: string | null = null;
    if (counter && remaining) {
      const line = src.split('\n').map(l => l.trim()).find(l => l.includes(`{${remaining}}`) && !l.includes('=') && !l.startsWith('//'));
      if (line && /^[{}\w\s/().,:-]+$/.test(line) && [...line.matchAll(/\{(\w+)\}/g)].every(m => m[1] === remaining || m[1] === limit)) template = line;
    }
    const clear =
      ctx.els.find(e => {
        const ev = e.events.onClick;
        return !!ev && addressable(e) && !isDyn(e) && new RegExp(`\\b${reEsc(setter)}\\(\\s*(''|""|\`\`)\\s*\\)`).test(handlerText(src, ev.expr));
      }) ?? null;
    return { state, field, limit, counter, template, remaining, atLimit: lim?.[1] ?? null, clear, initial: initialProp(ctx) };
  }
  return null;
}

/** The field starts empty in this variant (no initial text given, default ''). */
function startsEmpty(ctx: Ctx, t: TextModel, variant: string): boolean {
  if (!t.initial) return true;
  const v = variants(ctx).find(x => x.name === variant)?.props[t.initial];
  const d = ctx.a.jsx.propDefaults[t.initial];
  return v === undefined && (d === undefined || d === '' || d === "''" || d === '""');
}

function counterText(t: TextModel, remaining: number, limit: number): string | null {
  if (!t.template || !t.remaining || !t.limit) return null;
  return t.template.replace(new RegExp(`\\{${t.remaining}\\}`, 'g'), String(remaining)).replace(new RegExp(`\\{${t.limit}\\}`, 'g'), String(limit));
}

/** A live (not disabled) variant where the field starts empty and the limit is a known number. */
function textVariant(ctx: Ctx, t: TextModel): { variant: string; limit: number } | null {
  for (const v of liveVariants(ctx)) {
    const limit = t.limit ? numIn(ctx, v.name, t.limit) : null;
    if (limit !== null && limit > 0 && limit <= 40 && startsEmpty(ctx, t, v.name)) return { variant: v.name, limit };
  }
  return null;
}

/** A live variant where the field starts empty; the limit is not needed. */
function textVariantAny(ctx: Ctx, t: TextModel): { variant: string; limit: number | null } | null {
  return textVariant(ctx, t) ?? (liveVariants(ctx).filter(v => startsEmpty(ctx, t, v.name)).map(v => ({ variant: v.name, limit: null }))[0] ?? null);
}

const typeInto = (ctx: Ctx, el: JsxElement, text: string) => `await ${loc(ctx, el)}.pressSequentially('${text}');`;

rule('text-placeholder', ctx => {
  if (!has(ctx, /\bplaceholder\b/)) return null;
  const t = textModel(ctx);
  if (!t) return null;
  const p = attrInner(t.field.attrs.placeholder ?? '').replace(/^\{|\}$/g, '').trim();
  if (!propNames(ctx).includes(p)) return null;
  const v = liveVariants(ctx).find(x => literalOf(ctx, x.name, p) && startsEmpty(ctx, t, x.name));
  if (!v) return null;
  return {
    variant: v.name,
    lines: [
      `await expect(${loc(ctx, t.field)}).toHaveValue('');`,
      `await expect(${loc(ctx, t.field)}).toHaveAttribute('placeholder', '${esc(literalOf(ctx, v.name, p)!)}');`
    ]
  };
});

rule('text-counter', ctx => {
  if (!has(ctx, /\b(counter|remaining|characters? left)\b/) || !has(ctx, /\b(display|displays|show|shows|format|reads)\b/)) return null;
  if (has(ctx, /\b(typing|types|reach|reaches|clear|clicking)\b/)) return null;
  const t = textModel(ctx);
  const tv = t && textVariant(ctx, t);
  if (!t || !tv || !t.counter) return null;
  const full = counterText(t, tv.limit, tv.limit);
  const after = counterText(t, tv.limit - 2, tv.limit);
  if (!full || !after) return null;
  return {
    variant: tv.variant,
    lines: [
      `await expect(${loc(ctx, t.counter)}).toHaveText('${esc(full)}');`,
      typeInto(ctx, t.field, 'ab'),
      `await expect(${loc(ctx, t.counter)}).toHaveText('${esc(after)}');`
    ]
  };
});

rule('text-typing', ctx => {
  if (!has(ctx, /\b(typing|types|entering|enters)\b/) || !has(ctx, /\b(updates|shows|displays|decreases|reduces)\b/)) return null;
  if (has(ctx, /\b(call|calls|fire|fires|callback)\b/)) return null;
  const t = textModel(ctx);
  const tv = t && textVariantAny(ctx, t);
  if (!t || !tv) return null;
  const lines = [typeInto(ctx, t.field, 'ab'), `await expect(${loc(ctx, t.field)}).toHaveValue('ab');`];
  if (has(ctx, /\b(remaining|count|counter)\b/)) {
    if (tv.limit === null) return null;
    const after = t.counter && counterText(t, tv.limit - 2, tv.limit);
    if (!after) return null;
    lines.unshift(`await expect(${loc(ctx, t.counter!)}).toHaveText('${esc(counterText(t, tv.limit, tv.limit)!)}');`);
    lines.push(`await expect(${loc(ctx, t.counter!)}).toHaveText('${esc(after)}');`);
  }
  return { variant: tv.variant, lines };
});

rule('text-limit-class', ctx => {
  if (!has(ctx, /\b(reach|reaches|reached|at)\b.*\b(max|maximum|limit)\b/) || !has(ctx, /\b(class|indicator|styl\w*|highlight\w*)\b/)) return null;
  const t = textModel(ctx);
  const tv = t && textVariant(ctx, t);
  if (!t || !tv || !t.atLimit) return null;
  const carriers = ctx.els.filter(e => addressable(e) && !isDyn(e) && e.classLiterals.some(c => c.cond.trim() === t.atLimit));
  const el = best(ctx, carriers, 1) ?? (carriers.length === 1 ? carriers[0] : null);
  if (!el) return null;
  const cls = el.classLiterals.find(c => c.cond.trim() === t.atLimit)!.cls;
  const re = `/(^|\\s)${reEsc(cls)}(\\s|$)/`;
  return {
    variant: tv.variant,
    lines: [
      `await expect(${loc(ctx, el)}).not.toHaveClass(${re});`,
      typeInto(ctx, t.field, 'a'.repeat(tv.limit - 1)),
      `await expect(${loc(ctx, el)}).not.toHaveClass(${re});`,
      typeInto(ctx, t.field, 'a'),
      `await expect(${loc(ctx, el)}).toHaveClass(${re});`
    ]
  };
});

rule('text-limit', ctx => {
  if (!has(ctx, /\b(reach|reaches|reached|at)\b.*\b(max|maximum|limit)\b/)) return null;
  if (!has(ctx, /\b(no|cannot|can't|not)\b.*\b(more|additional|further|extra)\b.*\b(characters?|chars|text|input)\b/)) return null;
  const t = textModel(ctx);
  const tv = t && textVariant(ctx, t);
  if (!t || !tv) return null;
  return {
    variant: tv.variant,
    lines: [
      typeInto(ctx, t.field, 'a'.repeat(tv.limit)),
      `await expect(${loc(ctx, t.field)}).toHaveValue('${'a'.repeat(tv.limit)}');`,
      typeInto(ctx, t.field, 'bcd'),
      `await expect(${loc(ctx, t.field)}).toHaveValue('${'a'.repeat(tv.limit)}');`
    ]
  };
});

rule('text-clear-callback', ctx => {
  if (!has(ctx, /\bclear\w*\b/) || !has(ctx, /\b(call|calls|fire|fires|trigger|triggers|invoke|invokes)\b/) || negatesCallback(ctx)) return null;
  if (!has(ctx, /empty string|''|""|\bempty value\b/)) return null;
  const t = textModel(ctx);
  const tv = t && textVariantAny(ctx, t);
  if (!t || !tv || !t.clear) return null;
  const cb = mentionedCallbacks(ctx)[0] ?? firesOf(t.clear)[0];
  if (!cb || !firesOf(t.clear).includes(cb) || !variantSpies(ctx, tv.variant, cb)) return null;
  return {
    variant: tv.variant,
    lines: [
      typeInto(ctx, t.field, 'ab'),
      `const before = (await callArgs(page, '${cb}')).length;`,
      `await ${loc(ctx, t.clear)}.click();`,
      `const calls = await callArgs(page, '${cb}');`,
      `expect(calls).toHaveLength(before + 1);`,
      `expect(calls[calls.length - 1]).toEqual(['']);`
    ]
  };
});

rule('text-clear-after', ctx => {
  if (!has(ctx, /\bafter (clearing|it is cleared|being cleared)\b/) || !has(ctx, /\bdisabled\b/)) return null;
  const t = textModel(ctx);
  const tv = t && textVariantAny(ctx, t);
  if (!t || !tv || !t.clear) return null;
  return {
    variant: tv.variant,
    lines: [
      typeInto(ctx, t.field, 'ab'),
      `await expect(${loc(ctx, t.clear)}).toBeEnabled();`,
      `await ${loc(ctx, t.clear)}.click();`,
      `await expect(${loc(ctx, t.clear)}).toBeDisabled();`
    ]
  };
});

rule('text-clear', ctx => {
  if (!has(ctx, /\bclear\w*\b/) || !has(ctx, /\b(removes|clears|empties|erases|deletes|resets)\b/)) return null;
  const t = textModel(ctx);
  const tv = t && textVariantAny(ctx, t);
  if (!t || !tv || !t.clear) return null;
  const lines = [typeInto(ctx, t.field, 'abc'), `await ${loc(ctx, t.clear)}.click();`, `await expect(${loc(ctx, t.field)}).toHaveValue('');`];
  if (has(ctx, /\b(call|calls|fire|fires|trigger|triggers|invoke|invokes)\b/)) {
    const cbs = mentionedCallbacks(ctx);
    if (!cbs.length || negatesCallback(ctx) || cbs.some(cb => !firesOf(t.clear!).includes(cb) || !variantSpies(ctx, tv.variant, cb))) return null;
    lines.push(...cbs.map(cb => calledLine(cb)));
  }
  if (has(ctx, /\b(counter|remaining|count)\b/)) {
    const full = t.counter && tv.limit !== null && counterText(t, tv.limit, tv.limit);
    if (!full) return null;
    lines.push(`await expect(${loc(ctx, t.counter!)}).toHaveText('${esc(full)}');`);
  }
  return { variant: tv.variant, lines };
});

rule('text-clear-disabled', ctx => {
  if (!has(ctx, /\bclear\b/) || !has(ctx, /\bdisabled\b/) || !has(ctx, /\bempty\b/) || has(ctx, /disabled prop|after|even/)) return null;
  const t = textModel(ctx);
  const tv = t && textVariantAny(ctx, t);
  if (!t || !tv || !t.clear) return null;
  return {
    variant: tv.variant,
    lines: [
      `await expect(${loc(ctx, t.field)}).toHaveValue('');`,
      `await expect(${loc(ctx, t.clear)}).toBeDisabled();`,
      typeInto(ctx, t.field, 'a'),
      `await expect(${loc(ctx, t.clear)}).toBeEnabled();`
    ]
  };
});

rule('text-readonly-when-disabled', ctx => {
  if (!has(ctx, /\bdisabled\b/) || !has(ctx, /\b(cannot|can't|not)\b.*\b(edited|typed|changed|modified|entered)\b|read-?only/)) return null;
  if (has(ctx, /\beven\b/)) return null;
  const t = textModel(ctx);
  if (!t) return null;
  const variant = variantWith(ctx, 'disabled', v => v === 'true');
  if (!variant || !startsEmpty(ctx, t, variant)) return null;
  const lines = [
    `await expect(${loc(ctx, t.field)}).toBeDisabled();`,
    `await ${loc(ctx, t.field)}.pressSequentially('abc', { timeout: 1000 }).catch(() => {}); // a disabled field refuses input`,
    `await expect(${loc(ctx, t.field)}).toHaveValue('');`
  ];
  // "… and the Search button is disabled": the named, always-rendered button too.
  if (has(ctx, /\bbutton\b/)) {
    const buttons = ctx.els.filter(e => e !== t.field && e.tag === 'button' && addressable(e) && !isDyn(e) && e.attrs.disabled !== undefined && !gatingStates(ctx, e).length);
    const b = best(ctx, buttons, 1);
    if (!b) return null;
    lines.push(`await expect(${loc(ctx, b)}).toBeDisabled();`);
  }
  return { variant, lines };
});

// --- key presses and text-gated elements ------------------------------------------------

const KEYS: Record<string, string> = { enter: 'Enter', escape: 'Escape', esc: 'Escape', space: ' ', tab: 'Tab' };

rule('key-callback', ctx => {
  const m = ctx.c.match(/\bpress(?:es|ing)?\s+(?:the\s+)?(enter|escape|esc|space|tab)\b/);
  if (!m || negatesCallback(ctx)) return null;
  const key = KEYS[m[1]];
  const named = mentionedCallbacks(ctx);
  if (named.length !== 1) return null;
  const cb = named[0];
  // The element whose key handler checks this key and fires the callback.
  const keyName = key === ' ' ? "' '|\"Space\"|'Space'" : `'${key}'|"${key}"`;
  const el = ctx.els.find(e =>
    addressable(e) &&
    !isDyn(e) &&
    (['onKeyDown', 'onKeyUp', 'onKeyPress'] as const).some(ev => {
      const info = e.events[ev];
      return !!info && info.callbacks.includes(cb) && new RegExp(keyName).test(handlerText(ctx.a.source, info.expr));
    })
  );
  if (!el) return null;
  const variant = liveVariants(ctx).find(v => v.name === 'default' && variantSpies(ctx, v.name, cb))?.name;
  if (!variant || !enabledInVariant(ctx, el, variant)) return null;
  const pre = revealIn(ctx, el, variant);
  if (pre === null) return null;
  const typed = el.tag === 'textarea' || (el.tag === 'input' && !/checkbox|radio|file|submit|button|range/.test(inputType(el)));
  const withValue = typed && has(ctx, /\bwith (the )?(current|typed|entered|input) ?(input )?(value|text|query)\b/);
  const lines = [...pre];
  if (typed) lines.push(typeInto(ctx, el, 'abc'));
  else lines.push(`await ${loc(ctx, el)}.focus();`);
  lines.push(`await ${loc(ctx, el)}.press('${key === ' ' ? 'Space' : key}');`);
  if (withValue) lines.push(`expect(await callArgs(page, '${cb}')).toEqual([['abc']]);`);
  else lines.push(calledLine(cb));
  return { variant, lines };
});

rule('text-gated-visibility', ctx => {
  const t = textModel(ctx);
  if (!t) return null;
  const gated = ctx.els.filter(e => e !== t.field && addressable(e) && !isDyn(e) && e.conditions.some(c => nonEmptyGate(c, t.state)));
  const el = best(ctx, gated, 1);
  if (!el) return null;
  const hiddenWhenEmpty = has(ctx, /\b(not (be )?(visible|shown|displayed|rendered)|hidden|absent)\b/) && has(ctx, /\bempty\b/);
  const appearsOnTyping = has(ctx, /\b(appears?|becomes? visible|is (shown|displayed)|shows? up)\b/) && has(ctx, /\b(typed|types|typing|enters|entered)\b/);
  if (!hiddenWhenEmpty && !appearsOnTyping) return null;
  const tv = textVariantAny(ctx, t);
  if (!tv || !enabledInVariant(ctx, t.field, tv.variant)) return null;
  return {
    variant: tv.variant,
    lines: [
      `await expect(${loc(ctx, t.field)}).toHaveValue('');`,
      `await expect(${loc(ctx, el)}).toHaveCount(0);`,
      typeInto(ctx, t.field, 'a'),
      `await expect(${loc(ctx, el)}).toBeVisible();`
    ]
  };
});

// Generic fallbacks run after every specific family above.
for (const name of ['callback', 'prevent-when-blocked']) {
  const i = rules.findIndex(r => r[0] === name);
  if (i >= 0) rules.push(...rules.splice(i, 1));
}

/**
 * Props an element needs to be rendered at all: {dismissible && <button/>}
 * needs dismissible truthy, {!compact && ...} needs compact falsy.
 */
function propGates(ctx: Ctx, el: JsxElement): { prop: string; truthy: boolean }[] {
  const out: { prop: string; truthy: boolean }[] = [];
  const aliases = ctx.a.jsx.propAliases ?? {};
  for (const cond of el.conditions) {
    for (const part of cond.split('&&').map(x => x.trim().replace(/^\((.*)\)$/, '$1').trim())) {
      const m = part.match(/^(!?)\s*([A-Za-z_$][\w$]*)$/);
      if (!m) continue;
      const name = aliases[m[2]] ?? m[2];
      if (ctx.stateNames.includes(m[2]) || !propNames(ctx).includes(name)) continue;
      out.push({ prop: name, truthy: m[1] !== '!' });
    }
  }
  return out;
}

function satisfies(ctx: Ctx, variant: string, gates: { prop: string; truthy: boolean }[]): boolean {
  const v = variants(ctx).find(x => x.name === variant);
  if (!v) return false;
  return gates.every(g => {
    const val = v.props[g.prop] ?? ctx.a.jsx.propDefaults[g.prop];
    const on = val !== undefined && val !== 'false' && val !== "''" && val !== '""' && val !== '0';
    return on === g.truthy;
  });
}

/**
 * Rules pick 'default' unless the criterion calls for a setup. When a
 * targeted element only renders under a prop the default fixture does not
 * set, move the test to a variant that renders it.
 */
function gateVariant(ctx: Ctx, out: NonNullable<Out>): string {
  if (out.variant !== 'default') return out.variant;
  const body = out.lines.join('\n');
  const gates = ctx.els
    .filter(e => e.testId && e.testId.prefix && body.includes(e.testId.dynamic ? e.testId.prefix : `"${e.testId.raw}"`))
    .flatMap(e => withAncestors(ctx, [e]).flatMap(x => propGates(ctx, x)));
  if (!gates.length || satisfies(ctx, 'default', gates)) return out.variant;
  const ok = variants(ctx).find(v => satisfies(ctx, v.name, gates));
  return ok ? ok.name : out.variant;
}

/**
 * Safety net over every rule: a test must never assert the opposite of what
 * the criterion says about a callback, and a "was not called" assertion must
 * be able to fail (the variant has to record that callback).
 */
function polarityOk(ctx: Ctx, out: NonNullable<Out>): boolean {
  const body = out.lines.join('\n');
  const positive = [...body.matchAll(/callNames\(page\)\)\.toContain\('(\w+)'\)/g)].map(m => m[1]);
  const negative = [...body.matchAll(/callNames\(page\)\)\.not\.toContain\('(\w+)'\)/g)].map(m => m[1]);
  const named = mentionedCallbacks(ctx);
  if (negatesCallback(ctx) && positive.some(cb => !named.length || named.includes(cb))) return false;
  if (negative.some(cb => !variantSpies(ctx, out.variant, cb))) return false;
  return true;
}

export function synthesize(analysis: ComponentAnalysis, criterion: string): SynthesizedAssertion | null {
  const fx = readFixtures()[analysis.name] ?? { variants: [], controlled: [] };
  const ctx: Ctx = {
    a: analysis,
    raw: criterion,
    c: criterion.toLowerCase(),
    w: new Set(words(criterion)),
    els: analysis.jsx.elements,
    fx,
    compWords: new Set(splitWords(analysis.name).map(canon)),
    stateNames: Object.keys(analysis.jsx.setters)
  };

  for (const [name, fn] of rules) {
    const out = fn(ctx);
    if (!out || !out.lines.length) continue;
    if (!variantExists(ctx, out.variant) && out.variant !== 'default') continue;
    // Absence claims pick their own setup; everything else must render its target.
    if (!ABSENCE.test(ctx.c) && name !== 'absent-when-prop') out.variant = gateVariant(ctx, out);
    if (!polarityOk(ctx, out)) continue;
    return {
      rule: name,
      variant: out.variant,
      before: out.before ?? [],
      body: out.lines.join('\n').split('\n').join('\n    ')
    };
  }
  return null;
}
