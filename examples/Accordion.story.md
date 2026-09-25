# Accordion Component

A collapsible accordion component for organizing content into expandable/collapsible sections.

## Acceptance Criteria

- Renders accordion with multiple items from props
- Displays each item with a title and toggle button
- Shows content when item is expanded
- Hides content when item is collapsed
- Clicking button toggles item expanded state
- Displays expand/collapse icon that rotates
- Single item mode: expanding one item collapses others
- Multiple item mode (allowMultiple=true): multiple items can be expanded
- Calls onItemToggle callback when item is toggled
- Supports keyboard navigation (Enter/Space to toggle)
- Assigns unique data-testid to each item
- Uses aria-expanded attribute for accessibility
- Uses aria-controls for semantic associations
- Returns to collapsed state by default
- Handles empty items array gracefully
- All content is hidden when not expanded
- Button text displays item title clearly
- Visual icon indicates expansion state
