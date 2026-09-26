# Toggle Component

## Description
An accessible on/off switch component. Users can click the toggle to flip its state between on and off. The component maintains its own checked state, accepts an initial value via the `checked` prop, and notifies parent components of changes via `onChange`.

## Acceptance Criteria
- Toggle renders with the provided label text visible
- Toggle renders with `data-testid="toggle-state"` showing "Off" by default
- Toggle renders with `data-testid="toggle-state"` showing "On" when the `checked` prop is true
- Clicking the toggle switch flips the state from "Off" to "On"
- Clicking the toggle switch again flips the state back from "On" to "Off"
- Clicking the toggle calls the `onChange` callback with the new boolean value
- The switch button has `aria-checked` set to `false` when off and `true` when on
- The switch button has the class `toggle-on` when checked and no such class when unchecked
- The toggle switch is disabled and cannot be clicked when the `disabled` prop is true
- A disabled toggle does not call `onChange` when interacted with
