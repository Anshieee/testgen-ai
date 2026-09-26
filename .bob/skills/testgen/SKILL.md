---
name: testgen
description: Generate, run and prove grounded Playwright tests for a component with TestGenAI
metadata:
  user-invocable: true
  disable-model-invocation: true
  argument-hint: <ComponentName>
---

Use the TestGenAI MCP tools on the component named in the arguments ($ARGUMENTS):

1. testgen_analyze to see what can be asserted.
2. If examples/$ARGUMENTS.story.md is missing, write 8-12 observable acceptance criteria for it first.
3. testgen_generate, then testgen_run.
4. testgen_verify to make the passing tests prove themselves against mutants of the component.
5. Reply with a table: criterion | ASSERTED (rule) or PENDING | test result | proven (killed a mutant) or UNPROVEN or SUSPECT. Then list any failure and whether the component or the test is at fault. For every UNPROVEN or SUSPECT test, read the surviving mutant and say whether the test checks the wrong thing or the mutant is equivalent. Check that each asserted test proves its criterion, including negations.
