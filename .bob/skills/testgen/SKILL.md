---
name: testgen
description: Generate and run grounded Playwright tests for a component with TestGenAI
metadata:
  user-invocable: true
  disable-model-invocation: true
  argument-hint: <ComponentName>
---

Use the TestGenAI MCP tools on the component named in the arguments ($ARGUMENTS):

1. testgen_analyze to see what can be asserted.
2. If examples/$ARGUMENTS.story.md is missing, write 8-12 observable acceptance criteria for it first.
3. testgen_generate, then testgen_run.
4. Reply with a table: criterion | ASSERTED (rule) or PENDING | test result, then list any failure and whether the component or the test is at fault. Check that each asserted test proves its criterion, including negations.
