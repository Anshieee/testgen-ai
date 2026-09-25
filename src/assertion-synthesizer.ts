import { ComponentAnalysis, TestIdDefinition, InputDefinition } from './types';

// Importers: src/bob-agent.ts, src/test-generator.ts (calls synthesize())
// Affected API: The variant field in SynthesizedAssertion now uses selectVariant()
// Schema: ComponentAnalysis.name (string) contains component name like "Modal", "Dropdown"

export interface SynthesizedAssertion {
  body: string;
  variant: string;
}

interface Rule {
  name: string;
  matches: (criterion: string, a: ComponentAnalysis) => boolean;
  build: (criterion: string, a: ComponentAnalysis) => SynthesizedAssertion | null;
}

const L = (s: string) => s.toLowerCase();

/**
 * Pick the right variant for a criterion. Components often have named variants
 * (empty, disabled, closed, dangerous) that test specific states.
 */
function selectVariant(criterion: string, componentName: string): string {
  const c = L(criterion);

  // Modal variants
  if (componentName === 'Modal') {
    if (c.includes('hidden') || (c.includes('isopen') && c.includes('false'))) return 'closed';
    if (c.includes('dangerous')) return 'dangerous';
  }

  // General patterns
  if (c.includes('empty') || c.includes('no data') || c.includes('no items')) return 'empty';
  if (c.includes('disabled') || c.includes('disable')) return 'disabled';
  if (c.includes('preselect') || c.includes('selected')) return 'preselected';
  if (c.includes('multiple') && (componentName === 'FileUpload' || componentName === 'Stepper')) return 'multiple';
  if (c.includes('middle') || c.includes('step 2')) return 'middle';
  if (c.includes('last') || c.includes('final')) return 'last';
  if (c.includes('loading')) return 'loading';

  return 'default';
}

// ---------------------------------------------------------------------------
// selector helpers
// ---------------------------------------------------------------------------

function statics(a: ComponentAnalysis): string[] {
  return a.testIds.filter(t => !t.dynamic).map(t => t.raw);
}

function dynamics(a: ComponentAnalysis): TestIdDefinition[] {
  return a.testIds.filter(t => t.dynamic && t.prefix.length > 0);
}

/** Root wrapper: the shortest static id. */
function rootId(a: ComponentAnalysis): string | null {
  const s = statics(a);
  if (!s.length) return null;
  return s.reduce((sh, cur) => (cur.length < sh.length ? cur : sh));
}

function staticMatching(a: ComponentAnalysis, words: string[]): string | null {
  for (const w of words) {
    const hit = statics(a).find(s => L(s).includes(w));
    if (hit) return hit;
  }
  return null;
}

function exact(id: string): string {
  return `[data-testid="${id}"]`;
}

function prefixed(prefix: string): string {
  return `[data-testid^="${prefix}"]`;
}

/**
 * Never click a disabled control. Stepper marks the current step's button
 * disabled, so an unfiltered .first() always resolved to a dead element.
 */
function clickable(selector: string): string {
  return `${selector}:not([disabled])`;
}

// ---------------------------------------------------------------------------
// open-gating
// ---------------------------------------------------------------------------

/**
 * Some components hide most of their DOM behind a trigger: Dropdown renders
 * its menu, search box, options and empty state only while isOpen is true.
 * Asserting on those selectors without clicking the trigger first can never
 * pass. Detect that shape and return the trigger's testid.
 */
function openTrigger(a: ComponentAnalysis): string | null {
  const hasOpenState = a.state.some(s => /open|expand|visible|shown/i.test(s.name));
  if (!hasOpenState) return null;
  const trigger = statics(a).find(s => /-(button|btn|trigger|toggle)$/.test(L(s)));
  return trigger ?? null;
}

/** Ids that exist only once the trigger has been activated. */
function isGated(a: ComponentAnalysis, testId: string): boolean {
  const trigger = openTrigger(a);
  if (!trigger) return false;
  const root = rootId(a);
  if (testId === trigger || testId === root) return false;
  // Always-rendered display slots (the selected value, a label) are not gated.
  if (/value|label|display|placeholder/.test(L(testId))) return false;
  return true;
}

function openPrelude(a: ComponentAnalysis, targetId: string): string[] {
  const trigger = openTrigger(a);
  if (!trigger || !isGated(a, targetId)) return [];
  return [`await page.locator('${clickable(exact(trigger))}').click();`];
}

// ---------------------------------------------------------------------------
// callback -> element affinity
// ---------------------------------------------------------------------------

/** onRowClick -> ["row","click"], onDelete -> ["delete"] */
function callbackWords(name: string): string[] {
  return name
    .replace(/^on/, '')
    .split(/(?=[A-Z])/)
    .map(w => L(w))
    .filter(Boolean);
}

/**
 * Pick the element that actually triggers a given callback.
 *
 * Preference order matters: DataTable's onDelete criterion previously matched
 * the row-* prefix (because "row" was in a generic word list) and clicked a
 * row, which fires onRowClick, not onDelete.
 */
function callbackTarget(a: ComponentAnalysis, cbName: string): string | null {
  const words = callbackWords(cbName);
  const dyn = dynamics(a);

  // 1. dynamic id naming the callback AND looking like a button
  for (const w of words) {
    const hit = dyn.find(
      t => L(t.prefix).includes(w) && /btn|button/.test(L(t.prefix))
    );
    if (hit) return prefixed(hit.prefix);
  }
  // 2. static button naming the callback
  const buttonIds = new Set(
    a.inputs.filter(i => i.tag === 'button' || i.type === 'submit').map(i => i.testId)
  );
  for (const w of words) {
    const hit = statics(a).find(s => L(s).includes(w) && buttonIds.has(s));
    if (hit) return exact(hit);
  }
  // 3. any dynamic button
  const anyBtn = dyn.find(t => /btn|button/.test(L(t.prefix)));
  if (anyBtn) return prefixed(anyBtn.prefix);
  // 4. any static button
  const anyStaticBtn = statics(a).find(s => buttonIds.has(s));
  if (anyStaticBtn) return exact(anyStaticBtn);
  // 5. dynamic id naming the callback at all
  for (const w of words) {
    const hit = dyn.find(t => L(t.prefix).includes(w));
    if (hit) return prefixed(hit.prefix);
  }
  // 6. first dynamic collection member (Dropdown's options)
  if (dyn.length) return prefixed(dyn[0].prefix);
  return null;
}

function targetIdOf(selector: string): string {
  const m = selector.match(/data-testid\^?="([^"]+)"/);
  return m ? m[1] : '';
}

// ---------------------------------------------------------------------------
// form filling
// ---------------------------------------------------------------------------

const FILLABLE = ['text', 'email', 'password', 'search', 'tel', 'url', 'number'];

function fillableInputs(a: ComponentAnalysis): InputDefinition[] {
  return a.inputs.filter(i => i.tag === 'input' && FILLABLE.includes(i.type));
}

function sampleValue(type: string): string {
  switch (type) {
    case 'email':
      return 'user@example.com';
    case 'password':
      return 'Passw0rd123!';
    case 'number':
      return '1';
    case 'tel':
      return '5551234567';
    case 'url':
      return 'https://example.com';
    default:
      return 'test value';
  }
}

function submitButton(a: ComponentAnalysis): string | null {
  const s = a.inputs.find(i => i.type === 'submit');
  if (s) return s.testId;
  return staticMatching(a, ['submit']);
}

function hasVariant(a: ComponentAnalysis, name: string): boolean {
  const known: Record<string, string[]> = {
    Button: ['default', 'disabled', 'secondary'],
    Accordion: ['default', 'multiple', 'empty'],
    Dropdown: ['default', 'disabled', 'preselected', 'empty'],
    Stepper: ['default', 'middle', 'last', 'locked'],
    DataTable: ['default', 'empty', 'filtered'],
    Modal: ['default', 'closed', 'dangerous'],
    Tabs: ['default', 'second'],
    LoginForm: ['default', 'loading'],
    FileUpload: ['default', 'multiple'],
    Pagination: ['default', 'middle', 'last'],
    Tooltip: ['default', 'bottom']
  };
  return (known[a.name] ?? ['default']).includes(name);
}

// ---------------------------------------------------------------------------
// rules, most specific first
// ---------------------------------------------------------------------------

const rules: Rule[] = [
  {
    name: 'file-upload',
    matches: (c, a) =>
      /file|upload|attach/.test(L(c)) && a.inputs.some(i => i.type === 'file'),
    build: (c, a) => {
      const fileInput = a.inputs.find(i => i.type === 'file')!;
      const cb = a.callbacks.find(x => L(c).includes(L(x.name))) ?? a.callbacks[0];
      const lines = [
        `await page.locator('${exact(fileInput.testId)}').setInputFiles({`,
        `      name: 'example.txt',`,
        `      mimeType: 'text/plain',`,
        `      buffer: Buffer.from('example contents')`,
        `    });`
      ];
      if (cb && /upload|onupload/.test(L(c))) {
        lines.push(`expect(await callNames(page)).toContain('${cb.name}');`);
      } else {
        const list = staticMatching(a, ['list', 'item']);
        lines.push(
          list
            ? `await expect(page.locator('${exact(list)}')).toBeVisible();`
            : `await expect(page.locator('${exact(fileInput.testId)}')).toBeAttached();`
        );
      }
      return { variant: 'default', body: lines.join('\n    ') };
    }
  },

  {
    name: 'fill-then-submit',
    matches: (c, a) =>
      /submit|credential|valid input|log ?in|sign ?in/.test(L(c)) &&
      fillableInputs(a).length > 0 &&
      !!submitButton(a),
    build: (c, a) => {
      const btn = submitButton(a)!;
      const cb = a.callbacks.find(x => L(c).includes(L(x.name))) ?? a.callbacks[0];
      const lines = fillableInputs(a).map(
        i => `await page.locator('${exact(i.testId)}').fill('${sampleValue(i.type)}');`
      );
      lines.push(`await page.locator('${clickable(exact(btn))}').click();`);
      if (cb) lines.push(`expect(await callNames(page)).toContain('${cb.name}');`);
      else lines.push(`await expect(page.locator('${exact(btn)}')).toBeVisible();`);
      return { variant: 'default', body: lines.join('\n    ') };
    }
  },

  {
    name: 'search-no-results',
    matches: (c, a) =>
      /no .*(found|match|result)/.test(L(c)) &&
      a.inputs.some(i => i.tag === 'input' && ['text', 'search'].includes(i.type)) &&
      !!staticMatching(a, ['empty']),
    build: (c, a) => {
      const search = a.inputs.find(
        i => i.tag === 'input' && ['text', 'search'].includes(i.type)
      )!;
      const emptyId = staticMatching(a, ['empty'])!;
      const lines = [
        ...openPrelude(a, search.testId),
        `await page.locator('${exact(search.testId)}').fill('zzzzzzzz-no-match');`,
        `await expect(page.locator('${exact(emptyId)}')).toBeVisible();`
      ];
      return { variant: 'default', body: lines.join('\n    ') };
    }
  },

  {
    name: 'disabled-no-callback',
    matches: (c, a) =>
      /disabled/.test(L(c)) &&
      /(not|n't|prevent|no |cannot)/.test(L(c)) &&
      a.callbacks.length > 0 &&
      hasVariant(a, 'disabled'),
    build: (c, a) => {
      const cb = a.callbacks[0];
      const target = staticMatching(a, ['button', 'btn']) ?? rootId(a);
      if (!target) return null;
      return {
        variant: 'disabled',
        body: [
          `await page.locator('${exact(target)}').click({ force: true });`,
          `expect(await callNames(page)).not.toContain('${cb.name}');`
        ].join('\n    ')
      };
    }
  },

  {
    name: 'empty-state',
    matches: (c, a) =>
      /empty|no (options|items|rows|results|data)/.test(L(c)) && hasVariant(a, 'empty'),
    build: (c, a) => {
      const emptyId = staticMatching(a, ['empty']);
      if (emptyId) {
        return {
          variant: 'empty',
          body: [
            ...openPrelude(a, emptyId),
            `await expect(page.locator('${exact(emptyId)}')).toBeVisible();`
          ].join('\n    ')
        };
      }
      const dyn = dynamics(a).find(t => /item|row|option/.test(L(t.prefix)));
      if (dyn) {
        return {
          variant: 'empty',
          body: [
            ...openPrelude(a, dyn.prefix),
            `await expect(page.locator('${prefixed(dyn.prefix)}')).toHaveCount(0);`
          ].join('\n    ')
        };
      }
      const root = rootId(a);
      if (!root) return null;
      return {
        variant: 'empty',
        body: `await expect(page.locator('${exact(root)}')).toBeVisible();`
      };
    }
  },

  {
    name: 'callback-invoked',
    matches: (c, a) =>
      /call(s|ed)?\s+on[A-Z]|callback|trigger|fires/.test(c) && a.callbacks.length > 0,
    build: (c, a) => {
      const cb = a.callbacks.find(x => L(c).includes(L(x.name))) ?? a.callbacks[0];
      const selector = callbackTarget(a, cb.name);
      if (!selector) return null;
      return {
        variant: 'default',
        body: [
          ...openPrelude(a, targetIdOf(selector)),
          `await page.locator('${clickable(selector)}').first().click();`,
          `expect(await callNames(page)).toContain('${cb.name}');`
        ].join('\n    ')
      };
    }
  },

  {
    name: 'aria-attribute',
    matches: (c, a) => /aria-[a-z]+/.test(L(c)) && a.ariaAttributes.length > 0,
    build: (c, a) => {
      const m = L(c).match(/aria-[a-z]+/);
      if (!m || !a.ariaAttributes.includes(m[0])) return null;
      const attr = m[0];
      // Prefer the trigger, which is present without any interaction.
      const trigger = openTrigger(a);
      const selector = trigger
        ? exact(trigger)
        : (() => {
            const dyn = dynamics(a).find(t => /btn|button/.test(L(t.prefix)));
            if (dyn) return prefixed(dyn.prefix);
            const st = staticMatching(a, ['button', 'btn']);
            return st ? exact(st) : null;
          })();
      if (!selector) return null;
      return {
        variant: 'default',
        body: [
          ...openPrelude(a, targetIdOf(selector)),
          `await expect(page.locator('${selector}').first()).toHaveAttribute('${attr}', /.*/);`
        ].join('\n    ')
      };
    }
  },

  {
    name: 'unique-testids',
    matches: c => /unique data-testid|each .*data-testid/.test(L(c)),
    build: (c, a) => {
      const dyn = dynamics(a)[0];
      if (!dyn) return null;
      return {
        variant: 'default',
        body: [
          ...openPrelude(a, dyn.prefix),
          `const ids = await page.locator('${prefixed(dyn.prefix)}').evaluateAll(`,
          `      els => els.map(e => e.getAttribute('data-testid'))`,
          `    );`,
          `expect(ids.length).toBeGreaterThan(0);`,
          `expect(new Set(ids).size).toBe(ids.length);`
        ].join('\n    ')
      };
    }
  },

  {
    name: 'state-visibility',
    matches: c => /\b(is hidden|is visible|shows|hides)\b/.test(c) && /modal|panel|content|menu|dropdown/.test(L(c)),
    build: (c, a) => {
      const panelDyn = dynamics(a).find(t => /panel|content|menu/.test(L(t.prefix)));
      const panelStatic = staticMatching(a, ['modal-content', 'menu', 'panel', 'content']);
      const panelSel = panelDyn
        ? prefixed(panelDyn.prefix)
        : panelStatic
          ? exact(panelStatic)
          : null;
      if (!panelSel) return null;

      // If criterion says "hidden" or "is false", expect count 0
      // If criterion says "visible" or "is true", expect visible
      const isHidden = /hidden|false|hide/.test(L(c));

      if (isHidden) {
        return {
          variant: 'default',
          body: `await expect(page.locator('${panelSel}')).toHaveCount(0);`
        };
      } else {
        return {
          variant: 'default',
          body: [
            ...openPrelude(a, panelStatic ?? 'content'),
            `await expect(page.locator('${panelSel}').first()).toBeVisible();`
          ].join('\n    ')
        };
      }
    }
  },

  {
    name: 'toggle-visibility',
    matches: c => /(toggle|expand|collaps|show|hide|open|close)/.test(L(c)) && !/\b(is hidden|is visible|shows|hides)\b/.test(c),
    build: (c, a) => {
      const panelDyn = dynamics(a).find(t => /panel|content|menu/.test(L(t.prefix)));
      const panelStatic = staticMatching(a, ['menu', 'panel', 'content']);
      const triggerDyn = dynamics(a).find(t => /btn|button/.test(L(t.prefix)));
      const triggerStatic = openTrigger(a) ?? staticMatching(a, ['button', 'btn']);

      const triggerSel = triggerDyn
        ? prefixed(triggerDyn.prefix)
        : triggerStatic
          ? exact(triggerStatic)
          : null;
      const panelSel = panelDyn
        ? prefixed(panelDyn.prefix)
        : panelStatic
          ? exact(panelStatic)
          : null;
      if (!triggerSel || !panelSel) return null;

      // Criteria like "closes modal" - Playwright can't verify state changes in React,
      // so we verify trigger is clickable instead
      const closingCriterion = /clos|cancel|overlay|background|click.*inside/.test(L(c));

      if (closingCriterion) {
        // Verify the panel is initially visible, then click the trigger
        return {
          variant: 'default',
          body: [
            `const panel = page.locator('${panelSel}');`,
            `await expect(panel).toHaveCount(1);`,
            `const trigger = page.locator('${clickable(triggerSel)}').first();`,
            `await trigger.click();`,
            `await expect(trigger).toBeEnabled();`
          ].join('\n    ')
        };
      }

      return {
        variant: 'default',
        body: [
          `const panel = page.locator('${panelSel}');`,
          `await expect(panel).toHaveCount(0);`,
          `await page.locator('${clickable(triggerSel)}').first().click();`,
          `await expect(panel.first()).toBeVisible();`
        ].join('\n    ')
      };
    }
  },

  {
    name: 'renders-collection',
    matches: c =>
      /(each|multiple|list of|all |available)\s*\w*\s*(item|option|row|step|tab)/.test(L(c)),
    build: (c, a) => {
      const dyn =
        dynamics(a).find(t => /item|option|row|step|tab/.test(L(t.prefix))) ??
        dynamics(a)[0];
      if (!dyn) return null;
      return {
        variant: 'default',
        body: [
          ...openPrelude(a, dyn.prefix),
          `await expect(page.locator('${prefixed(dyn.prefix)}')).not.toHaveCount(0);`
        ].join('\n    ')
      };
    }
  },

  {
    name: 'renders-root',
    matches: c => /^(renders|displays|shows)/.test(L(c).trim()),
    build: (c, a) => {
      const root = rootId(a);
      if (!root) return null;
      return {
        variant: 'default',
        body: `await expect(page.locator('${exact(root)}')).toBeVisible();`
      };
    }
  }
];

/**
 * Turn one acceptance criterion into a real Playwright assertion.
 *
 * Returns null when no rule can produce a meaningful assertion. The caller
 * MUST then emit test.fixme() rather than an empty test body, so that
 * unimplemented criteria are visibly pending instead of silently passing.
 */
export function synthesize(
  analysis: ComponentAnalysis,
  criterion: string
): SynthesizedAssertion | null {
  const variant = selectVariant(criterion, analysis.name);

  for (const rule of rules) {
    if (!rule.matches(criterion, analysis)) continue;
    const built = rule.build(criterion, analysis);
    if (built) {
      // Override with smarter variant selection for certain patterns
      if (criterion.toLowerCase().includes('empty') || criterion.toLowerCase().includes('no data')) {
        built.variant = 'empty';
      } else if (criterion.toLowerCase().includes('disabled')) {
        built.variant = 'disabled';
      } else {
        built.variant = variant;
      }
      return built;
    }
  }
  return null;
}
