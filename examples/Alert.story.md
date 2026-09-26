# Alert Component

## Description
A contextual feedback message that appears inline on the page to inform users about the status of an action or the state of the system. Alerts can be informational, positive, cautionary, or critical. Dismissible alerts let the user remove them once read.

## Acceptance Criteria
- The alert displays the message text passed to it
- When a title is provided, the title appears above the message
- When no title is provided, the title area is not rendered
- The alert reflects the correct severity: info, success, warning, and error variants are all supported
- A dismissible alert shows a dismiss button
- A non-dismissible alert does not show a dismiss button
- Clicking the dismiss button removes the alert from the page
- Clicking the dismiss button calls the onDismiss callback
- After dismissal the alert is no longer visible
- The dismiss button has an accessible label so screen-reader users know its purpose
- The alert container has the ARIA role "alert" so assistive technology announces it automatically
