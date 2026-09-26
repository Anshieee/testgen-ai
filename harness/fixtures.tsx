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
    secondary: { props: { label: 'Click me', onClick: spy('onClick'), variant: 'secondary' } },
    small: { props: { label: 'Click me', onClick: spy('onClick'), size: 'small' } },
    large: { props: { label: 'Click me', onClick: spy('onClick'), size: 'large' } }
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
    locked: { props: { steps: stepperSteps, currentStep: 's2', onStepChange: spy('onStepChange'), disableNavigation: true } },
    single: { props: { steps: [stepperSteps[0]], onStepChange: spy('onStepChange') } },
    empty: { props: { steps: [], onStepChange: spy('onStepChange') } }
  },
  DataTable: {
    default: { props: { data: tableRows, onRowClick: spy('onRowClick'), onDelete: spy('onDelete') } },
    empty: { props: { data: [], onRowClick: spy('onRowClick'), onDelete: spy('onDelete') } },
    filtered: { props: { data: tableRows, filterStatus: 'active', onDelete: spy('onDelete') } },
    filteredInactive: { props: { data: tableRows, filterStatus: 'inactive', onDelete: spy('onDelete') } },
    filteredPending: { props: { data: tableRows, filterStatus: 'pending', onDelete: spy('onDelete') } }
  },
  Modal: {
    default: { props: { isOpen: true, title: 'Confirm action', children: <p>Modal body</p>, onClose: spy('onClose'), onConfirm: spy('onConfirm'), confirmText: 'Yes, continue', cancelText: 'Not now' } },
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
    multiple: { props: { onUpload: spy('onUpload'), onError: spy('onError'), multiple: true } },
    limited: { props: { onUpload: spy('onUpload'), onError: spy('onError'), maxSize: 16 } },
    typed: { props: { onUpload: spy('onUpload'), onError: spy('onError'), accept: '.png,.jpg' } }
  },
  Pagination: {
    default: { props: { currentPage: 1, totalPages: 5, onPageChange: spy('onPageChange') } },
    middle: { props: { currentPage: 3, totalPages: 5, onPageChange: spy('onPageChange') } },
    last: { props: { currentPage: 5, totalPages: 5, onPageChange: spy('onPageChange') } },
    manyMiddle: { props: { currentPage: 10, totalPages: 20, onPageChange: spy('onPageChange') } },
    manyNearStart: { props: { currentPage: 2, totalPages: 20, onPageChange: spy('onPageChange') } },
    manyNearEnd: { props: { currentPage: 19, totalPages: 20, onPageChange: spy('onPageChange') } }
  },
  Tooltip: {
    default: { props: { content: 'Helpful hint', children: <button>Hover me</button>, delay: 0 } },
    bottom: { props: { content: 'Helpful hint', children: <button>Hover me</button>, position: 'bottom', delay: 0 } },
    left: { props: { content: 'Helpful hint', children: <button>Hover me</button>, position: 'left', delay: 0 } },
    right: { props: { content: 'Helpful hint', children: <button>Hover me</button>, position: 'right', delay: 0 } },
    delayed: { props: { content: 'Helpful hint', children: <button>Hover me</button>, delay: 600 } },
    defaultDelay: { props: { content: 'Helpful hint', children: <button>Hover me</button> } }
  },
  Toggle: {
    default: { props: { label: 'Dark mode', onChange: spy('onChange') } },
    checked: { props: { label: 'Dark mode', checked: true, onChange: spy('onChange') } },
    disabled: { props: { label: 'Dark mode', disabled: true, onChange: spy('onChange') } }
  },
  Rating: {
    default: { props: { label: 'Product rating', onChange: spy('onChange') } },
    preselected: { props: { label: 'Product rating', value: 3, onChange: spy('onChange') } },
    disabled: { props: { label: 'Product rating', disabled: true, onChange: spy('onChange') } },
    readonly: { props: { label: 'Product rating', value: 4, readOnly: true } },
    maxSeven: { props: { label: 'Product rating', max: 7, onChange: spy('onChange') } }
  },
  // Generated by testgen-ai from Alert.tsx prop types; edit freely.
  Alert: {
    default: { props: { message: 'Message text', title: 'Title text', onDismiss: spy('onDismiss') } },
    success: { props: { message: 'Message text', title: 'Title text', onDismiss: spy('onDismiss'), severity: 'success' } },
    warning: { props: { message: 'Message text', title: 'Title text', onDismiss: spy('onDismiss'), severity: 'warning' } },
    error: { props: { message: 'Message text', title: 'Title text', onDismiss: spy('onDismiss'), severity: 'error' } },
    noTitle: { props: { message: 'Message text', onDismiss: spy('onDismiss') } },
    dismissible: { props: { message: 'Message text', title: 'Title text', onDismiss: spy('onDismiss'), dismissible: true } }
  },
  // Generated by testgen-ai from Counter.tsx prop types; edit freely.
  Counter: {
    default: { props: { onChange: spy('onChange') } },
    initialvalue: { props: { onChange: spy('onChange'), initialValue: 3 } },
    min: { props: { onChange: spy('onChange'), min: 0 } },
    max: { props: { onChange: spy('onChange'), max: 7 } },
    step: { props: { onChange: spy('onChange'), step: 3 } },
    disabled: { props: { onChange: spy('onChange'), disabled: true } },
    disabledmid: { props: { onChange: spy('onChange'), disabled: true, initialValue: 5 } }
  },
  // Generated by testgen-ai from CharTextarea.tsx prop types; edit freely.
  CharTextarea: {
    default: { props: { maxLength: 5, placeholder: 'Type here', onChange: spy('onChange') } },
    noPlaceholder: { props: { maxLength: 5, onChange: spy('onChange') } },
    disabled: { props: { maxLength: 5, placeholder: 'Type here', onChange: spy('onChange'), disabled: true } },
    disabledWithText: { props: { maxLength: 5, placeholder: 'Type here', onChange: spy('onChange'), disabled: true, initialValue: 'hi' } }
  },
  // Generated by testgen-ai from SearchBox.tsx prop types; edit freely.
  SearchBox: {
    default: { props: { placeholder: 'Type here', onChange: spy('onChange'), onSearch: spy('onSearch'), onClear: spy('onClear') } },
    noPlaceholder: { props: { onChange: spy('onChange'), onSearch: spy('onSearch'), onClear: spy('onClear') } },
    disabled: { props: { placeholder: 'Type here', onChange: spy('onChange'), onSearch: spy('onSearch'), onClear: spy('onClear'), disabled: true } },
    disabledWithValue: { props: { placeholder: 'Type here', initialValue: 'hello', onChange: spy('onChange'), onSearch: spy('onSearch'), onClear: spy('onClear'), disabled: true } }
  }
};

/**
 * Controlled components: the harness plays the role of the parent that owns
 * the state. When the named callback fires, the returned props are merged
 * into the component's props and it re-renders, exactly as a real parent
 * would do with useState. Without this, "clicking X closes the modal" could
 * never be observed, because Modal's visibility is owned by its parent.
 */
export const controlled: Record<string, Record<string, (...args: any[]) => Record<string, unknown>>> = {
  Modal: { onClose: () => ({ isOpen: false }) },
  Pagination: { onPageChange: (page: number) => ({ currentPage: page }) }
};
