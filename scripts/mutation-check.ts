/**
 * Mutation check: do the generated tests catch real bugs?
 *
 * Each mutation is a realistic defect planted in one example component.
 * For every mutation the component's spec is run; the mutation counts as
 * CAUGHT when at least one test that passes on the unmodified component
 * fails on the mutated one. The source file is always restored.
 *
 * Usage: ts-node scripts/mutation-check.ts [testDir] [label]
 *   testDir defaults to tests/e2e. Writes reports/mutation-<label>.json.
 */
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

interface Mutation {
  component: string;
  description: string;
  find: string;
  replace: string;
}

export const MUTATIONS: Mutation[] = [
  { component: 'Accordion', description: 'allowMultiple ignored (always single mode)', find: 'if (!allowMultiple) {', replace: 'if (true) {' },
  { component: 'Accordion', description: 'onItemToggle never called', find: 'onItemToggle?.(id);', replace: '' },
  { component: 'Accordion', description: 'aria-expanded stuck at false', find: 'aria-expanded={expandedItems.has(item.id)}', replace: 'aria-expanded={false}' },
  { component: 'Button', description: 'disabled prop not forwarded', find: 'disabled={disabled}', replace: 'disabled={false}' },
  { component: 'Button', description: 'variant class hard-coded', find: 'button-${variant}', replace: 'button-primary' },
  { component: 'DataTable', description: 'bulk delete removes every row, not just selected', find: 'selectedRows.forEach((id) => {', replace: 'sortedData.forEach(({ id }) => {' },
  { component: 'DataTable', description: 'row checkbox click also triggers onRowClick', find: 'onClick={(e) => e.stopPropagation()}', replace: '' },
  { component: 'DataTable', description: 'status filter ignored', find: "filterStatus === 'all' ? true : row.status === filterStatus", replace: 'true' },
  { component: 'DataTable', description: 'onDelete receives the row index instead of its id', find: 'onDelete?.(row.id);', replace: 'onDelete?.(String(sortedData.indexOf(row)));' },
  { component: 'Dropdown', description: 'menu stays open after selecting an option', find: 'onSelect?.(option);\n    setIsOpen(false);', replace: 'onSelect?.(option);' },
  { component: 'Dropdown', description: 'search box does not filter', find: 'opt.label.toLowerCase().includes(searchTerm.toLowerCase())', replace: 'true' },
  { component: 'Dropdown', description: 'click outside no longer closes the menu', find: "document.addEventListener('mousedown', handleClickOutside);", replace: '' },
  { component: 'FileUpload', description: 'maxSize off by one (rejects a file of exactly maxSize)', find: 'file.size > maxSize', replace: 'file.size >= maxSize' },
  { component: 'FileUpload', description: 'remove button does not remove the file', find: 'selectedFiles.filter((_, i) => i !== index)', replace: 'selectedFiles.filter(() => true)' },
  { component: 'FileUpload', description: 'error not cleared after a valid selection', find: 'setError(null);', replace: '' },
  { component: 'LoginForm', description: 'required-field validation removed', find: 'if (!email || !password) {', replace: 'if (false) {' },
  { component: 'LoginForm', description: 'onSubmit arguments swapped', find: 'onSubmit(email, password);', replace: 'onSubmit(password, email);' },
  { component: 'LoginForm', description: 'inputs stay enabled while loading', find: 'onChange={(e) => setEmail(e.target.value)}\n          disabled={isLoading}', replace: 'onChange={(e) => setEmail(e.target.value)}' },
  { component: 'Modal', description: 'overlay click no longer closes', find: 'className="modal-overlay" onClick={onClose}', replace: 'className="modal-overlay"' },
  { component: 'Modal', description: 'clicks inside the dialog bubble to the overlay and close it', find: 'onClick={(e) => e.stopPropagation()}', replace: '' },
  { component: 'Modal', description: 'cancel button confirms instead of closing', find: 'data-testid="modal-cancel-btn"\n            onClick={onClose}', replace: 'data-testid="modal-cancel-btn"\n            onClick={onConfirm}' },
  { component: 'Pagination', description: 'Next skips a page', find: 'onPageChange(currentPage + 1);', replace: 'onPageChange(currentPage + 2);' },
  { component: 'Pagination', description: 'Previous enabled on the first page', find: 'const canPrevious = currentPage > 1;', replace: 'const canPrevious = currentPage > 0;' },
  // Planted before Bob wrote tests for Pagination's pending layout criteria (bob_sessions/04).
  { component: 'Pagination', description: 'leading ellipsis never shown when pages are skipped', find: '{startPage > 2 && <span className="ellipsis">...</span>}', replace: '' },
  { component: 'Pagination', description: 'last page button missing when the window ends early', find: '{endPage < totalPages && (', replace: '{false && (' },
  { component: 'Pagination', description: 'window shows 7 page numbers instead of 5', find: 'const maxVisible = 5;', replace: 'const maxVisible = 7;' },
  { component: 'Pagination', description: 'window starts at the current page instead of centring on it', find: 'currentPage - Math.floor(maxVisible / 2)', replace: 'currentPage' },
  { component: 'Stepper', description: 'Previous not disabled on the first step', find: 'disabled={currentIndex === 0}', replace: 'disabled={false}' },
  { component: 'Stepper', description: 'current step also marked completed', find: 'const isCompleted = (index: number) => index < currentIndex;', replace: 'const isCompleted = (index: number) => index <= currentIndex;' },
  { component: 'Tabs', description: 'disabled tabs can be activated', find: 'if (!tab?.disabled) {', replace: 'if (true) {' },
  { component: 'Tooltip', description: 'delay prop ignored (always 200ms)', find: '}, delay);', replace: '}, 200);' },
  { component: 'Tooltip', description: 'tooltip does not hide on mouse leave', find: '    setIsVisible(false);\n  };', replace: '  };' },
  // Components written by IBM Bob (Toggle: bob_sessions/01, Rating: bob_sessions/02)
  { component: 'Toggle', description: 'onChange never called', find: 'onChange?.(next);', replace: '' },
  { component: 'Toggle', description: 'state text inverted (shows On when off)', find: "{checked ? 'On' : 'Off'}", replace: "{checked ? 'Off' : 'On'}" },
  { component: 'Toggle', description: 'aria-checked stuck at false', find: 'aria-checked={checked}', replace: 'aria-checked={false}' },
  { component: 'Toggle', description: 'toggle-on class never applied', find: "className={checked ? 'toggle-on' : undefined}", replace: 'className={undefined}' },
  { component: 'Rating', description: 'fill is off by one (clicked star not filled)', find: 'const isFilled = star <= filled;', replace: 'const isFilled = star < filled;' },
  { component: 'Rating', description: 'hover highlight not cleared on mouse leave', find: '    setHovered(null);', replace: '' },
  { component: 'Rating', description: 'empty-state text changed', find: "'Not rated'", replace: "'No rating'" },
  { component: 'Rating', description: 'onChange receives a 0-based index instead of the star value', find: 'onChange?.(star);', replace: 'onChange?.(star - 1);' },
  { component: 'Rating', description: 'read-only is ignored on click', find: 'if (readOnly || disabled) return;', replace: 'if (disabled) return;' },
  // Alert: written by IBM Bob in held-out round 3 (bob_sessions/03)
  { component: 'Alert', description: 'dismiss does not remove the alert', find: 'setDismissed(true);', replace: '' },
  { component: 'Alert', description: 'onDismiss never called', find: 'onDismiss?.();', replace: '' },
  { component: 'Alert', description: 'dismiss button shown even when not dismissible', find: '{dismissible && (', replace: '{(' },
  { component: 'Alert', description: 'empty title element rendered when no title', find: '{title && (', replace: '{(' },
  { component: 'Alert', description: 'severity class hard-coded to info', find: 'alert-${severity}', replace: 'alert-info' },
  { component: 'Alert', description: 'dismiss button loses its accessible label', find: 'aria-label="Dismiss alert"', replace: '' }
];

const root = path.resolve(__dirname, '..');
const testDir = process.argv[2] ?? 'tests/e2e';
const label = process.argv[3] ?? path.basename(testDir);

function run(spec: string): { passed: Set<string>; failed: Set<string> } {
  const out = path.join(root, 'test-results', `mutation-${label}.json`);
  try {
    execSync(`npx playwright test ${spec} --reporter=json --workers=4`, {
      cwd: root,
      stdio: 'ignore',
      env: { ...process.env, TESTGEN_TEST_DIR: testDir, PLAYWRIGHT_JSON_OUTPUT_NAME: out },
      timeout: 240_000
    });
  } catch {
    /* failing tests exit non-zero */
  }
  const passed = new Set<string>();
  const failed = new Set<string>();
  const walk = (s: any) => {
    (s.suites ?? []).forEach(walk);
    for (const spec of s.specs ?? []) {
      for (const t of spec.tests) {
        const r = t.results[t.results.length - 1];
        if (t.status === 'skipped') continue;
        (r?.status === 'passed' ? passed : failed).add(spec.title);
      }
    }
  };
  walk(JSON.parse(fs.readFileSync(out, 'utf-8')));
  return { passed, failed };
}

const clean: Record<string, Set<string>> = {};
const results: { component: string; description: string; caught: boolean; by: string[] }[] = [];

// TESTGEN_MUTATE_ONLY=Toggle,Rating limits the run to those components.
const only = process.env.TESTGEN_MUTATE_ONLY?.split(',').map(x => x.trim()).filter(Boolean);
for (const m of MUTATIONS.filter(x => !only || only.includes(x.component))) {
  const spec = `${m.component}.spec.ts`;
  if (!clean[m.component]) clean[m.component] = run(spec).passed;
  const file = path.join(root, 'examples', `${m.component}.tsx`);
  const original = fs.readFileSync(file, 'utf-8');
  if (!original.includes(m.find)) throw new Error(`mutation not applicable: ${m.component}: ${m.description}`);
  try {
    fs.writeFileSync(file, original.replace(m.find, m.replace));
    const { failed } = run(spec);
    const by = [...failed].filter(t => clean[m.component].has(t));
    results.push({ component: m.component, description: m.description, caught: by.length > 0, by });
    console.log(`${by.length ? 'CAUGHT' : 'MISSED'}  ${m.component}: ${m.description}${by.length ? `  <- ${by[0]}` : ''}`);
  } finally {
    fs.writeFileSync(file, original);
  }
}

const caught = results.filter(r => r.caught).length;
console.log(`\n${label}: caught ${caught} of ${results.length} planted bugs`);
fs.mkdirSync(path.join(root, 'reports'), { recursive: true });
fs.writeFileSync(
  path.join(root, 'reports', `mutation-${label}.json`),
  JSON.stringify({ testDir, caught, total: results.length, results }, null, 2)
);
