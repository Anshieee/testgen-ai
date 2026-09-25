# Modal Component

A customizable modal dialog component for confirmations, alerts, and forms.

## Acceptance Criteria

- Modal is hidden when isOpen prop is false
- Modal is visible when isOpen prop is true
- Displays modal title from title prop
- Displays modal content from children prop
- Close button (×) closes modal by calling onClose callback
- Clicking overlay background closes modal
- Cancel button closes modal without confirming
- Confirm button calls onConfirm callback when present
- Confirm button text customizable via confirmText prop
- Cancel button text customizable via cancelText prop
- Danger modal variant shows red confirm button when isDangerous is true
- Clicking inside modal content doesn't close modal
- Modal handles both confirmation and info-only modes
- Accessibility: Close button has aria-label
