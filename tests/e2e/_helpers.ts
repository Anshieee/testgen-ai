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
