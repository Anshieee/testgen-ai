# Dropdown Component

A searchable dropdown select component with filtering and keyboard support.

## Acceptance Criteria

- Renders dropdown button with selected value or placeholder
- Clicking button opens dropdown menu
- Menu displays all available options from props
- Clicking option selects it and closes menu
- Selected option is highlighted visually
- Search input filters options by label
- Shows "No options found" when no matches
- Handles disabled state (button disabled, menu closed)
- Calls onSelect callback with selected option
- Closes menu when clicking outside dropdown
- Closes menu when option is selected
- Displays selected option value in button
- Arrow icon rotates when menu is open
- Supports aria-expanded and aria-haspopup for accessibility
- Each option has unique data-testid
- Option click event works correctly
- Search input updates filter in real-time
- Empty options array handled gracefully
- Multiple rapid selections work correctly
