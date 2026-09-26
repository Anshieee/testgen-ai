# SearchBox Component

## Description
A search input field with a submit button and a clear button. Users can type a query, submit it by pressing Enter or clicking the Search button, and reset the field with the clear button. The component tracks its own input value and notifies the parent of changes, submissions, and clears.

## Acceptance Criteria
- The search input renders with the provided placeholder text when no value is entered
- Typing into the search input updates the displayed value and calls the onChange callback with the new text
- The clear button is not visible when the input is empty
- The clear button appears once the user has typed at least one character
- Clicking the clear button empties the input and calls the onClear callback
- Clicking the clear button also calls the onChange callback with an empty string
- Pressing Enter while the input is focused calls the onSearch callback with the current input value
- Clicking the Search button calls the onSearch callback with the current input value
- When the disabled prop is true, the input cannot be typed in and the Search button is disabled
- When the disabled prop is true, the clear button is disabled when it is visible
- The search input has an accessible label "Search"
- The clear button has an accessible label "Clear search"
