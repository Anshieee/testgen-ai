# Rating Component

## Description
An interactive star-rating widget that lets users select a score from 1 to a configurable maximum (default 5). The selected value is displayed as a text summary beneath the stars. The component can be placed in a read-only or disabled state. Parent components are notified of changes via an `onChange` callback.

## Acceptance Criteria
- Renders the correct number of star buttons (default 5)
- Displays "Not rated" when no value has been selected
- Displays the selected value as "<n> / <max>" after a star is clicked
- Clicking a star selects that rating and calls the onChange callback with the numeric value
- The clicked star and all stars before it receive the filled style (rating-star-filled class)
- Stars after the selected star are rendered as unfilled
- Hovering over a star highlights that star and all stars before it without changing the committed value
- Moving the mouse away from the stars reverts the highlight to the committed value
- A disabled Rating cannot be clicked and does not fire onChange
- A read-only Rating cannot be clicked and does not fire onChange
- The star buttons have descriptive aria-label attributes (e.g. "3 stars")
- The component renders a visible label text identifying the rating group
