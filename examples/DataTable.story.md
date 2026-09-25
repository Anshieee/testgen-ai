# DataTable Component

A sortable, filterable data table with multi-select capabilities and bulk actions.

## Acceptance Criteria

- Renders table with data rows from props
- Displays columns: select checkbox, name, email, status, created date, actions
- Allows clicking row to trigger onRowClick callback with row data
- Allows sorting data by name, email, or status prop
- Allows filtering by status prop (active, inactive, pending, all)
- Supports multi-select with individual row checkboxes
- Select all checkbox selects/deselects all visible rows
- Delete button on each row triggers onDelete callback with row id
- Delete Selected button bulk deletes all selected rows
- Delete Selected button is disabled when no rows are selected
- Shows "No data available" message when data array is empty
- Handles empty data array gracefully without errors
- Clicking on a row selects it visually without triggering onRowClick during checkbox interaction
- Status column displays status with appropriate styling
- Date formatting displays in locale-appropriate format
