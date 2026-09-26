/// <reference types="vite/client" />
import React, { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { fixtures, controlled } from './fixtures';

// Every component in examples/ is registered automatically: a file
// examples/Foo.tsx must export `Foo` (named) or a default export.
const modules = import.meta.glob('../examples/*.tsx', { eager: true }) as Record<string, Record<string, unknown>>;
const registry: Record<string, React.ComponentType<any>> = {};
for (const [file, mod] of Object.entries(modules)) {
  const name = file.split('/').pop()!.replace(/\.tsx$/, '');
  const C = (mod[name] ?? mod.default) as React.ComponentType<any> | undefined;
  if (C) registry[name] = C;
}

window.__calls = [];
(window as any).__props = {};

const params = new URLSearchParams(window.location.search);
const componentName = params.get('component') ?? '';
const variant = params.get('variant') ?? 'default';

const Component = registry[componentName];
const fixture = fixtures[componentName]?.[variant];

function Harness() {
  if (!Component) {
    return (
      <div data-testid="harness-error">
        Unknown component: {componentName || '(none supplied)'}
      </div>
    );
  }
  if (!fixture) {
    return (
      <div data-testid="harness-error">
        Unknown variant "{variant}" for {componentName}
      </div>
    );
  }
  return <Controlled component={Component} initial={fixture.props} />;
}

/**
 * Renders the component with fixture props. Callbacks listed in `controlled`
 * update the props afterwards, the way a parent component would. The current
 * props are exposed on window.__props so tests can compare rendered output
 * against the exact values the component received.
 */
function Controlled({
  component: C,
  initial
}: {
  component: React.ComponentType<any>;
  initial: Record<string, unknown>;
}) {
  const [overrides, setOverrides] = useState<Record<string, unknown>>({});
  const props = useMemo(() => {
    const merged: Record<string, unknown> = { ...initial, ...overrides };
    const patches = controlled[componentName] ?? {};
    for (const [cb, patch] of Object.entries(patches)) {
      const original = merged[cb] as ((...a: unknown[]) => void) | undefined;
      if (!original) continue;
      merged[cb] = (...args: unknown[]) => {
        original(...args);
        setOverrides(o => ({ ...o, ...patch(...args) }));
      };
    }
    return merged;
  }, [initial, overrides]);
  (window as any).__props = props;
  return (
    <div data-testid="harness-root">
      <C {...(props as any)} />
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Harness />);
