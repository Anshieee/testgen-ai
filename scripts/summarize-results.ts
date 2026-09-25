import * as fs from 'fs';
const r = JSON.parse(fs.readFileSync('test-results/results.json', 'utf-8'));
const tally: Record<string, number> = {};
const fails: string[] = [];
function walk(suite: any, file: string) {
  for (const s of suite.suites ?? []) walk(s, s.file ?? file);
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests) {
      const res = t.results[t.results.length - 1];
      const status = t.status === 'skipped' ? 'pending' : res?.status ?? t.status;
      tally[status] = (tally[status] ?? 0) + 1;
      if (status !== 'passed' && status !== 'pending') {
        const msg = (res?.error?.message ?? '').replace(/\x1b\[[0-9;]*m/g, '').split('\n').filter(Boolean).slice(0, 3).join(' | ');
        fails.push(`${file} :: ${spec.title}\n     ${msg.slice(0, 300)}`);
      }
    }
  }
}
walk(r, '');
console.log(tally);
fails.forEach(f => console.log(' -', f));
