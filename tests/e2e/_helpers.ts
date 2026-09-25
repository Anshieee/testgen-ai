import type { Page } from '@playwright/test';

export interface RecordedCall {
  name: string;
  args: unknown[];
}

/** Read the callback invocations recorded by the harness. */
export async function getCalls(page: Page): Promise<RecordedCall[]> {
  return page.evaluate(
    () => (window as unknown as { __calls: RecordedCall[] }).__calls
  );
}

export async function callNames(page: Page): Promise<string[]> {
  return (await getCalls(page)).map(c => c.name);
}

/** Arguments of every recorded call to `name`, in order. */
export async function callArgs(page: Page, name: string): Promise<unknown[][]> {
  return (await getCalls(page)).filter(c => c.name === name).map(c => c.args);
}

/**
 * A value from the props the harness passed to the component, by dotted
 * path ("title", "items.0.title"). Lets tests compare rendered output with
 * the exact fixture data instead of hard-coding strings.
 */
export async function prop<T = unknown>(page: Page, path: string): Promise<T> {
  return page.evaluate(p => {
    let v: any = (window as any).__props;
    for (const k of p.split('.')) v = v == null ? v : v[k];
    return typeof v === 'object' && v !== null && '$$typeof' in v ? '[element]' : v;
  }, path) as Promise<T>;
}

/** One field from every entry of an array prop: propList(page, 'tabs', 'label'). */
export async function propList<T = unknown>(page: Page, path: string, field?: string): Promise<T[]> {
  return page.evaluate(
    ([p, f]) => {
      let v: any = (window as any).__props;
      for (const k of p.split('.')) v = v == null ? v : v[k];
      return (v ?? []).map((x: any) => (f ? x?.[f] : x));
    },
    [path, field ?? ''] as const
  ) as Promise<T[]>;
}

/** Index of the member of a collection that carries `attr` (e.g. aria-current). */
export async function markedIndex(page: Page, selector: string, attr: string, value?: string): Promise<number> {
  return page.locator(selector).evaluateAll(
    (els, [a, v]) => els.findIndex(e => (v ? e.getAttribute(a) === v : e.hasAttribute(a))),
    [attr, value ?? ''] as const
  );
}
