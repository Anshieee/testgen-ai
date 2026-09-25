# Tabs Component

Tabbed interface for organizing content across multiple sections.

## Acceptance Criteria

- Displays all tabs from tabs prop
- First tab is active by default
- Can set default active tab via defaultTabId prop
- Clicking tab button activates that tab
- Active tab button shows active styling
- Displays content of active tab
- Active tab button has aria-selected="true"
- Inactive tab buttons have aria-selected="false"
- Disabled tabs cannot be clicked
- Disabled tabs show disabled styling
- Tab buttons have proper ARIA roles (tablist, tab)
- Tab panel has proper ARIA controls
- Tab content updates when tab changes
- onTabChange callback fires when tab is clicked
- Each tab can have different content types
