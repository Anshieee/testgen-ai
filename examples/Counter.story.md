# Counter Component

## Description
A quantity counter that lets users increment or decrement a numeric value within a defined minimum/maximum range. The counter displays the current value and disables boundary buttons when the limit is reached. A Reset button returns the value to its initial setting.

## Acceptance Criteria
- The counter displays its initial value when first rendered
- Clicking the increment button increases the displayed value by one step
- Clicking the decrement button decreases the displayed value by one step
- The increment button is disabled when the value reaches the maximum
- The decrement button is disabled when the value reaches the minimum
- Clicking the Reset button returns the value to the initial value
- Incrementing calls the onChange callback with the new value
- Decrementing calls the onChange callback with the new value
- When the counter is disabled, none of the buttons can be clicked and no value changes occur
- The counter never displays a value below the minimum or above the maximum
