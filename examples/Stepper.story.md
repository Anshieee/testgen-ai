# Stepper Component

A multi-step wizard component for guiding users through a process.

## Acceptance Criteria

- Renders all steps from props with labels
- Displays current step as active/highlighted
- Previous steps marked as completed with checkmark
- Clicking completed step navigates back to it
- Clicking current step is disabled
- Clicking future steps is disabled (except next step)
- Next button advances to next step
- Previous button goes back to previous step
- First step has Previous button disabled
- Last step has Next button disabled
- Step indicator shows current position (e.g. "Step 2 of 5")
- Connector lines show progress between steps
- Connector lines highlight for completed steps
- Calls onStepChange callback when step changes
- Supports disableNavigation prop to prevent clicking
- Each step has unique data-testid
- Handles single step gracefully
- Handles empty steps array gracefully
- Step status prop reflects in styling
