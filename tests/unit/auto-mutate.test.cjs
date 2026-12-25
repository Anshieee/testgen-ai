'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { deriveMutants, findSuspects, parseVerifyArgs } = require('../../dist/auto-mutate.js');

const SAMPLE_COUNTER = `
import React, { useState } from 'react';

interface CounterProps {
  initial?: number;
  min?: number;
  max?: number;
  disabled?: boolean;
  onChange?: (val: number) => void;
}

export const Counter: React.FC<CounterProps> = ({
  initial = 0,
  min = 0,
  max = 10,
  disabled = false,
  onChange
}) => {
  const [count, setCount] = useState(initial);
  const inc = () => {
    if (count >= max) return;
    const next = count + 1;
    setCount(next);
    onChange?.(next);
  };
  return (
    <div>
      <span>{count}</span>
      <button disabled={disabled || count >= max} onClick={inc}>+</button>
    </div>
  );
};
`;

test('deriveMutants derives diverse valid mutants within max budget', () => {
  const mutants = deriveMutants(SAMPLE_COUNTER, 12);
  assert.ok(mutants.length > 0 && mutants.length <= 12);
  const ops = new Set(mutants.map(m => m.op));
  assert.ok(ops.size >= 4, `expected diverse operators, got: ${[...ops].join(', ')}`);
  mutants.forEach((m, i) => {
    assert.equal(m.id, i + 1);
    assert.ok(m.line >= 1);
    assert.notEqual(m.before, m.after);
  });
});

test('deriveMutants tracks touched identifiers from code, not string literals', () => {
  const src = `
export const Banner = ({ show }: { show: boolean }) => (
  <div>{show && <span>Multiple files not allowed</span>}</div>
);
`;
  const mutants = deriveMutants(src, 10);
  const cond = mutants.find(m => m.op === 'condition inverted');
  assert.ok(cond, 'expected condition inverted mutant');
  assert.ok(!cond.touched.includes('Multiple'));
});

test('findSuspects flags passing test claiming deleted guard identifier', () => {
  const mutants = deriveMutants(SAMPLE_COUNTER, 30);
  const maxGuard = mutants.find(m => m.op === 'guard removed' && m.touched.includes('max'));
  assert.ok(maxGuard, 'expected guard removed mutant touching max');

  const green = ['Increment button is disabled when the value reaches the maximum'];
  const results = mutants.map(m => ({
    id: m.id,
    op: m.op,
    line: m.line,
    killed: false,
    killedBy: []
  }));

  const suspects = findSuspects('Counter', green, results, mutants);
  assert.equal(suspects.length, 1);
  assert.equal(suspects[0].identifier, 'max');
  assert.equal(suspects[0].op, 'guard removed');
});

test('findSuspects ignores changed prop default when fixture overrides it', () => {
  const src = `
export const Tooltip = ({ delay = 200, text }: { delay?: number; text: string }) => {
  return <div>{text}</div>;
};
`;
  const mutants = deriveMutants(src, 10);
  const numMut = mutants.find(m => m.op === 'number changed' && m.touched.includes('delay'));
  assert.ok(numMut, 'expected number changed mutant for delay default');

  const green = ['Shows tooltip after delay'];
  const results = [{ id: numMut.id, op: numMut.op, line: numMut.line, killed: false, killedBy: [] }];
  const fixtureProps = new Map([['Shows tooltip after delay', { delay: '600' }]]);

  const suspects = findSuspects('Tooltip', green, results, mutants, fixtureProps);
  assert.equal(suspects.length, 0);
});

test('findSuspects does not flag test that already killed a mutant for the same concept', () => {
  const mutants = deriveMutants(SAMPLE_COUNTER, 30);
  const maxMutant = mutants.find(m => m.touched.length === 1 && m.touched[0] === 'max');
  assert.ok(maxMutant, 'expected an unambiguous mutant touching only max');

  const title = 'Increment button is disabled when the value reaches the maximum';
  const results = mutants.map(m => ({
    id: m.id,
    op: m.op,
    line: m.line,
    killed: m.id === maxMutant.id,
    killedBy: m.id === maxMutant.id ? [title] : []
  }));

  const suspects = findSuspects('Counter', [title], results, mutants);
  assert.equal(
    suspects.filter(s => s.identifier === 'max').length,
    0,
    `expected max not to be flagged once killed, got: ${JSON.stringify(suspects)}`
  );
});

test('parseVerifyArgs supports positional defaults and standalone flags', () => {
  const def = parseVerifyArgs(['Counter'], {});
  assert.equal(def.component, 'Counter');
  assert.equal(def.testDir, 'tests/e2e');
  assert.equal(def.max, 30);
  assert.equal(def.dryRun, false);
  assert.equal(def.failOnSuspect, false);

  const custom = parseVerifyArgs(
    [
      '--file', 'src/MyModal.tsx',
      '--spec', 'e2e/MyModal.spec.ts',
      '--max', '15',
      '--out', 'reports/modal.json',
      '--test-cmd', 'npx playwright test --reporter=json',
      '--dry-run',
      '--fail-on-suspect'
    ],
    { TESTGEN_MAX_MUTANTS: '99' }
  );
  assert.equal(custom.component, 'MyModal');
  assert.equal(custom.testDir, 'e2e');
  assert.equal(custom.componentFile, 'src/MyModal.tsx');
  assert.equal(custom.specFile, 'e2e/MyModal.spec.ts');
  assert.equal(custom.max, 15);
  assert.equal(custom.out, 'reports/modal.json');
  assert.equal(custom.testCmd, 'npx playwright test --reporter=json');
  assert.equal(custom.dryRun, true);
  assert.equal(custom.failOnSuspect, true);

  const envFallback = parseVerifyArgs(['Counter', 'tests/r4'], { TESTGEN_MAX_MUTANTS: '24' });
  assert.equal(envFallback.max, 24);
  assert.equal(envFallback.testDir, 'tests/r4');
});

test('parseVerifyArgs rejects invalid flags and missing values', () => {
  assert.throws(() => parseVerifyArgs(['Counter', '--unknown']), /Unknown flag/);
  assert.throws(() => parseVerifyArgs(['Counter', '--max']), /Missing value/);
  assert.throws(() => parseVerifyArgs(['Counter', '--max', '0']), /Invalid value/);
  assert.throws(() => parseVerifyArgs(['Counter', '--max', 'abc']), /Invalid value/);
});
