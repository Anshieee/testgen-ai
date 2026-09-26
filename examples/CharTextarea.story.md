# CharTextarea Component

## Description
A multi-line text input with a character limit. The counter shows how many characters remain. Once the limit is reached users cannot type more. A Clear button empties the field. The whole control can be disabled.

## Acceptance Criteria
- The textarea renders with the provided placeholder text when the value is empty
- The character counter displays the remaining characters out of the maximum in the format "remaining/max"
- Typing in the textarea updates the displayed value and decreases the remaining character count
- When the text length reaches the maximum, no additional characters can be entered
- When the text length reaches the maximum, the counter receives a visual indicator class that it is at the limit
- The Clear button is disabled when the textarea is empty
- Clicking the Clear button removes all text and resets the character counter to the full maximum
- After clearing, the Clear button becomes disabled again
- When the disabled prop is true, the textarea cannot be edited
- When the disabled prop is true, the Clear button is disabled even when there is existing text
- Typing fires the onChange callback with the current value on every keystroke
- Clicking Clear fires the onChange callback with an empty string
