import React from 'react';

/**
 * Callback recorder. Generated tests assert against window.__calls to verify
 * that a component invoked its callback props with the expected arguments.
 */
declare global {
  interface Window {
    __calls: Array<{ name: string; args: unknown[] }>;
  }
}

export function spy(name: string) {
  return (...args: unknown[]) => {
    window.__calls.push({ name, args });
  };
}

export interface Fixture {
  props: Record<string, unknown>;
}

const accordionItems = [
  { id: 'a1', title: 'First section', content: 'First section body' },
  { id: 'a2', title: 'Second section', content: 'Second section body' },
  { id: 'a3', title: 'Third section', content: 'Third section body' }
];

const dropdownOptions = [
  { id: 'o1', label: 'Apple', value: 'apple' },
  { id: 'o2', label: 'Banana', value: 'banana' },
  { id: 'o3', label: 'Cherry', value: 'cherry' }
];

const stepperSteps = [
  { id: 's1', label: 'Account' },
  { id: 's2', label: 'Profile' },
  { id: 's3', label: 'Review' }
];

const tableRows = [
  { id: 'r1', name: 'Ada Lovelace', email: 'ada@example.com', status: 'active' as const, createdAt: '2024-01-01' },
  { id: 'r2', name: 'Alan Turing', email: 'alan@example.com', status: 'inactive' as const, createdAt: '2024-01-02' },
  { id: 'r3', name: 'Grace Hopper', email: 'grace@example.com', status: 'pending' as const, createdAt: '2024-01-03' }
];

const tabItems = [
  { id: 't1', label: 'Overview', content: <p>Overview panel</p> },
  { id: 't2', label: 'Details', content: <p>Details panel</p> },
  { id: 't3', label: 'Disabled', content: <p>Never shown</p>, disabled: true }
];

/**
 * Each component has a `default` fixture plus named variants that generated
 * tests can request via ?variant=<name>.
 */
export const fixtures: Record<string, Record<string, Fixture>> = {
  Button: {
    default: { props: { label: 'Click me', onClick: spy('onClick') } },
    disabled: { props: { label: 'Click me', onClick: spy('onClick'), disabled: true } },
    secondary: { props: { label: 'Click me', onClick: spy('onClick'), variant: 'secondary' } }
  },
  Accordion: {
    default: { props: { items: accordionItems, onItemToggle: spy('onItemToggle') } },
    multiple: { props: { items: accordionItems, allowMultiple: true, onItemToggle: spy('onItemToggle') } },
    empty: { props: { items: [], onItemToggle: spy('onItemToggle') } }
  },
  Dropdown: {
    default: { props: { options: dropdownOptions, placeholder: 'Choose one', onSelect: spy('onSelect') } },
    disabled: { props: { options: dropdownOptions, placeholder: 'Choose one', onSelect: spy('onSelect'), disabled: true } },
    preselected: { props: { options: dropdownOptions, selectedId: 'o2', onSelect: spy('onSelect') } },
    empty: { props: { options: [], placeholder: 'Choose one', onSelect: spy('onSelect') } }
  },
  Stepper: {
    default: { props: { steps: stepperSteps, currentStep: 's1', onStepChange: spy('onStepChange') } },
    middle: { props: { steps: stepperSteps, currentStep: 's2', onStepChange: spy('onStepChange') } },
    last: { props: { steps: stepperSteps, currentStep: 's3', onStepChange: spy('onStepChange') } },
    locked: { props: { steps: stepperSteps, currentStep: 's1', onStepChange: spy('onStepChange'), disableNavigation: true } }
  },
  DataTable: {
    default: { props: { data: tableRows, onRowClick: spy('onRowClick'), onDelete: spy('onDelete') } },
    empty: { props: { data: [], onRowClick: spy('onRowClick'), onDelete: spy('onDelete') } },
    filtered: { props: { data: tableRows, filterStatus: 'active', onDelete: spy('onDelete') } }
  },
  Modal: {
    default: { props: { isOpen: true, title: 'Confirm action', children: <p>Modal body</p>, onClose: spy('onClose'), onConfirm: spy('onConfirm') } },
    closed: { props: { isOpen: false, title: 'Confirm action', children: <p>Modal body</p>, onClose: spy('onClose') } },
    dangerous: { props: { isOpen: true, title: 'Delete item', children: <p>Cannot be undone</p>, onClose: spy('onClose'), onConfirm: spy('onConfirm'), isDangerous: true } }
  },
  Tabs: {
    default: { props: { tabs: tabItems, onTabChange: spy('onTabChange') } },
    second: { props: { tabs: tabItems, defaultTabId: 't2', onTabChange: spy('onTabChange') } }
  },
  LoginForm: {
    default: { props: { onSubmit: spy('onSubmit') } },
    loading: { props: { onSubmit: spy('onSubmit'), isLoading: true } }
  },
  FileUpload: {
    default: { props: { onUpload: spy('onUpload'), onError: spy('onError') } },
    multiple: { props: { onUpload: spy('onUpload'), onError: spy('onError'), multiple: true } }
  },
  Pagination: {
    default: { props: { currentPage: 1, totalPages: 5, onPageChange: spy('onPageChange') } },
    middle: { props: { currentPage: 3, totalPages: 5, onPageChange: spy('onPageChange') } },
    last: { props: { currentPage: 5, totalPages: 5, onPageChange: spy('onPageChange') } }
  },
  Tooltip: {
    default: { props: { content: 'Helpful hint', children: <button>Hover me</button>, delay: 0 } },
    bottom: { props: { content: 'Helpful hint', children: <button>Hover me</button>, position: 'bottom', delay: 0 } }
  }
};
