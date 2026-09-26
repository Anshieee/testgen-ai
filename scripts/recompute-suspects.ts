/**
 * Re-run the lie detector on saved verify reports without re-running any
 * tests: re-derives the same mutants from pristine sources and recomputes
 * suspects with the current rules.
 *   RDIR=reports SRC_DIR=examples npx ts-node --transpile-only scripts/recompute-suspects.ts
 */
import * as fs from 'fs';
import { deriveMutants, findSuspects, testFixtureProps } from '../src/auto-mutate';
for (const f of fs.readdirSync(process.env.RDIR!).filter(x => /^verify-.*\.json$/.test(x))) {
  const p = process.env.RDIR + '/' + f;
  const d = JSON.parse(fs.readFileSync(p, 'utf-8'));
  const src = fs.readFileSync(process.env.SRC_DIR + '/' + d.component + '.tsx', 'utf-8');
  const mutants = deriveMutants(src, d.mutants.length);
  const ok = mutants.length === d.mutants.length && mutants.every((m, i) => m.op === d.mutants[i].op && m.after === d.mutants[i].after);
  if (!ok) { console.log('SKIP (mutants differ)', f); continue; }
  const green = d.tests.filter((t: any) => t.baseline === 'passed').map((t: any) => t.title);
  const before = new Set((d.suspects ?? []).map((x: any) => x.test)).size;
  d.suspects = findSuspects(d.component, green, d.mutants, mutants, testFixtureProps(fs.readFileSync(d.spec, 'utf-8'), d.component));
  fs.writeFileSync(p, JSON.stringify(d, null, 2));
  console.log(f, 'suspects', before, '->', new Set(d.suspects.map((x: any) => x.test)).size);
}
