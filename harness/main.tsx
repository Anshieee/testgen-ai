import React from 'react';
import { createRoot } from 'react-dom/client';
import { fixtures } from './fixtures';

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
  Tooltip
};

window.__calls = [];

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
  return (
    <div data-testid="harness-root">
      <Component {...(fixture.props as any)} />
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Harness />);
