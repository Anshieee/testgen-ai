import React, { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { fixtures, controlled } from './fixtures';

import { Button } from '../examples/Button';
import { Accordion } from '../examples/Accordion';
import { Dropdown } from '../examples/Dropdown';
import { Stepper } from '../examples/Stepper';
import { DataTable } from '../examples/DataTable';
import { Modal } from '../examples/Modal';
import { Tabs } from '../examples/Tabs';
import { LoginForm } from '../examples/LoginForm';
import { FileUpload } from '../examples/FileUpload';
import { Pagination } from '../examples/Pagination';
import { Tooltip } from '../examples/Tooltip';
import { Toggle } from '../examples/Toggle';
import { Rating } from '../examples/Rating';

const registry: Record<string, React.ComponentType<any>> = {
  Button,
  Accordion,
  Dropdown,
  Stepper,
  DataTable,
  Modal,
  Tabs,
  LoginForm,
  FileUpload,
  Pagination,
  Tooltip,
  Toggle,
  Rating
};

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
