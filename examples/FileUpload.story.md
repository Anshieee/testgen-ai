# FileUpload Component

Drag-and-drop file upload component with validation.

## Acceptance Criteria

- Drop zone accepts dragged files
- Drop zone shows visual feedback when dragging over
- Clicking drop zone opens file picker
- File input accepts files and triggers onUpload
- Selected files display in a list
- Each file shows name and remove button
- Remove button deletes file from selection
- Multiple file support controlled by multiple prop
- Validates against maxSize prop
- Shows error message when file too large
- Shows error message when multiple files not allowed
- onError callback fires when validation fails
- Accept attribute filters file types
- Error message clears when valid files selected
- Handles empty file selection gracefully
