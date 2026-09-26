import * as fs from 'fs';
import * as path from 'path';

/**
 * One self-contained HTML page that shows, per component, every acceptance
 * criterion, the rule that turned it into an assertion (or that it is
 * pending), the test result, and which planted bugs the tests caught.
 *
 * Inputs are files the other commands already write:
 *   tests/e2e/*.spec.ts              generated specs (rule comments, fixme)
 *   reports/results.json             Playwright JSON reporter output
 *   reports/mutation-*.json          scripts/mutation-check.ts output
 *   reports/heldout.json             held-out rounds (optional, hand-kept)
 */

interface Criterion {
  title: string;
  rule: string | null; // null = test.fixme()
  result: 'passed' | 'failed' | 'pending' | 'not run';
}

interface Mutation {
  component: string;
  description: string;
  caught: boolean;
  by: string[];
}

interface HeldoutRound {
  round: string;
  component: string;
  session: string;
  criteria: number;
  correct: number;
  pending: number;
  wrong: number;
  note: string;
}

interface VerifyReport {
  component: string;
  spec: string;
  mutants: { id: number; op: string; line: number; before: string; after: string; killed: boolean; killedBy: string[] }[];
  tests: { title: string; baseline: string; kills: number }[];
  score: { killed: number; total: number };
  unproven: string[];
  suspects?: { test: string; word: string; identifier: string; mutant: number; op: string; line: number }[];
}

interface MutationFile {
  testDir: string;
  caught: number;
  total: number;
  results: Mutation[];
}

export interface ReportOptions {
  specDir: string;
  resultsPath: string;
  mutationPath: string;
  heldoutPath: string;
  out: string;
  /** v1 generator's planted-bug result (reports/mutation-baseline.json) */
  baselinePath?: string;
  /** directory holding reports/verify-*.json */
  verifyDir?: string;
  /** Bob's gap tests vs the generated suite on the same planted bugs */
  gap?: { component: string; generatedPath: string; bobPath: string };
}

const unescape = (s: string) => s.replace(/\\'/g, "'").replace(/\\\\/g, '\\');

function readSpec(file: string): Criterion[] {
  const src = fs.readFileSync(file, 'utf-8');
  const out: Criterion[] = [];
  const re = /(?:\/\/ derived by rule: ([\w-]+)\n\s*)?test(\.fixme)?\('((?:[^'\\]|\\.)*)'/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    out.push({ title: unescape(m[3]), rule: m[2] ? null : m[1] ?? 'unknown', result: 'not run' });
  }
  return out;
}

function readResults(file: string): Map<string, Criterion['result']> {
  const map = new Map<string, Criterion['result']>();
  if (!fs.existsSync(file)) return map;
  const json = JSON.parse(fs.readFileSync(file, 'utf-8'));
  const walk = (suite: any, fileName: string) => {
    for (const s of suite.suites ?? []) walk(s, s.file ?? fileName);
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests ?? []) {
        const last = t.results?.[t.results.length - 1];
        const status: Criterion['result'] =
          t.status === 'skipped' ? 'pending' : last?.status === 'passed' ? 'passed' : 'failed';
        map.set(`${path.basename(fileName)}::${spec.title}`, status);
      }
    }
  };
  walk(json, '');
  return map;
}

function readJson<T>(file: string, fallback: T): T {
  return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf-8')) as T) : fallback;
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function buildReport(opts: ReportOptions): { html: string; summary: Record<string, number> } {
  const results = readResults(opts.resultsPath);
  const mutation = readJson<{ results: Mutation[] }>(opts.mutationPath, { results: [] }).results;
  const heldout = readJson<HeldoutRound[]>(opts.heldoutPath, []);
  const baseline = opts.baselinePath ? readJson<MutationFile | null>(opts.baselinePath, null) : null;
  const verifyDir = opts.verifyDir ?? path.dirname(opts.mutationPath);
  const verifies: VerifyReport[] = fs.existsSync(verifyDir)
    ? fs
        .readdirSync(verifyDir)
        .filter(f => /^verify-.+\.json$/.test(f))
        .sort()
        .map(f => ({ file: f, r: readJson<VerifyReport>(path.join(verifyDir, f), null as any) }))
        .filter(x => x.r && x.r.score)
        .map(x => x.r)
    : [];
  const gapGen = opts.gap ? readJson<MutationFile | null>(opts.gap.generatedPath, null) : null;
  const gapBob = opts.gap ? readJson<MutationFile | null>(opts.gap.bobPath, null) : null;

  const specs = fs
    .readdirSync(opts.specDir)
    .filter(f => f.endsWith('.spec.ts'))
    .sort();

  const components = specs.map(f => {
    const name = f.replace(/\.spec\.ts$/, '');
    const criteria = readSpec(path.join(opts.specDir, f)).map(c => ({
      ...c,
      result: results.get(`${f}::${c.title}`) ?? (c.rule === null ? 'pending' : 'not run')
    }));
    const bugs = mutation.filter(m => m.component === name);
    return { name, criteria, bugs };
  });

  const all = components.flatMap(c => c.criteria);
  const bugs = components.flatMap(c => c.bugs);
  const summary = {
    components: components.length,
    criteria: all.length,
    asserted: all.filter(c => c.rule !== null).length,
    passed: all.filter(c => c.result === 'passed').length,
    failed: all.filter(c => c.result === 'failed').length,
    pending: all.filter(c => c.rule === null).length,
    bugsPlanted: bugs.length,
    bugsCaught: bugs.filter(b => b.caught).length,
    verifyKilled: 0,
    verifyTotal: 0,
    unionKilled: 0,
    unproven: 0,
    suspects: 0
  };
  const ownVerifies = verifies.filter(v => v.spec === `${opts.specDir}/${v.component}.spec.ts`);
  for (const v of ownVerifies) {
    summary.verifyKilled += v.score.killed;
    summary.verifyTotal += v.score.total;
    summary.unproven += v.unproven.length;
    summary.suspects += new Set((v.suspects ?? []).map(x => x.test)).size;
  }

  const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);

  const tile = (label: string, value: string, sub: string) =>
    `<div class="tile"><div class="tile-label">${label}</div><div class="tile-value">${value}</div><div class="tile-sub">${sub}</div></div>`;

  const chip = (c: Criterion) =>
    c.rule === null
      ? `<span class="chip chip-pending">pending</span>`
      : `<span class="chip chip-rule">${esc(c.rule)}</span>`;

  const result = (r: Criterion['result']) =>
    `<span class="res res-${r.replace(' ', '-')}">${r === 'passed' ? '✓ passed' : r === 'failed' ? '✗ failed' : r === 'pending' ? '– pending' : 'not run'}</span>`;

  const componentBlocks = components
    .map(c => {
      const asserted = c.criteria.filter(x => x.rule !== null).length;
      const passed = c.criteria.filter(x => x.result === 'passed').length;
      const caught = c.bugs.filter(b => b.caught).length;
      const rows = c.criteria
        .map(
          x =>
            `<tr><td class="crit">${esc(x.title)}</td><td>${chip(x)}</td><td>${result(x.result)}</td></tr>`
        )
        .join('');
      const bugRows = c.bugs
        .map(
          b =>
            `<li class="${b.caught ? 'caught' : 'missed'}"><span class="bug-mark">${b.caught ? 'caught' : 'missed'}</span> ${esc(b.description)}${
              b.caught && b.by[0] ? `<div class="by">by “${esc(b.by[0])}”</div>` : ''
            }</li>`
        )
        .join('');
      return `
<details class="comp">
  <summary>
    <span class="comp-name">${esc(c.name)}</span>
    <span class="bar" aria-hidden="true"><span style="width:${pct(asserted, c.criteria.length)}%"></span></span>
    <span class="comp-stat">${asserted}/${c.criteria.length} asserted · ${passed} passed${
        c.bugs.length ? ` · ${caught}/${c.bugs.length} bugs caught` : ''
      }</span>
  </summary>
  <div class="comp-body">
    <table><thead><tr><th>Acceptance criterion</th><th>Rule</th><th>Result</th></tr></thead><tbody>${rows}</tbody></table>
    ${c.bugs.length ? `<h4>Planted bugs</h4><ul class="bugs">${bugRows}</ul>` : ''}
  </div>
</details>`;
    })
    .join('\n');

  const heldoutRows = heldout
    .map(
      h =>
        `<tr><td>${esc(h.round)}</td><td><b>${esc(h.component)}</b></td><td class="num">${h.correct} / ${h.criteria}</td><td class="num">${h.pending}</td><td class="num ${h.wrong ? 'warn' : ''}">${h.wrong}</td><td class="note">${esc(h.note)}</td></tr>`
    )
    .join('');

  const greenSection = baseline
    ? `<h2>Green is not the same as useful</h2>
<p class="lede">Same components, same planted bugs, one at a time. A bug counts as caught only if at least one passing test fails on the broken build.</p>
<div class="card"><table><thead><tr><th>Suite</th><th>Planted bugs caught</th><th></th></tr></thead><tbody>
<tr><td>v1 generator <code>${esc(baseline.testDir)}</code></td><td class="num warn">${baseline.caught} / ${baseline.total}</td><td class="bar-cell"><span class="bar"><span style="width:${pct(baseline.caught, baseline.total)}%;background:var(--bad)"></span></span></td></tr>
<tr><td>Current generator <code>${esc(opts.specDir)}</code></td><td class="num good">${summary.bugsCaught} / ${summary.bugsPlanted}</td><td class="bar-cell"><span class="bar"><span style="width:${pct(summary.bugsCaught, summary.bugsPlanted)}%;background:var(--good)"></span></span></td></tr>
</tbody></table></div>`
    : '';

  const opLabel = (m: VerifyReport['mutants'][number]) => `${esc(m.op)} <span class="muted">· line ${m.line}</span>`;
  // Bob's gap tests are verified against the same mutants (same source,
  // same budget); a mutant counts as caught if either suite kills it.
  const bobFor = new Map(verifies.filter(v => v.spec.startsWith('tests/bob/')).map(v => [v.component, v]));
  const withBob = (v: VerifyReport): number | null => {
    const b = bobFor.get(v.component);
    if (!b || !v.spec.startsWith(`${opts.specDir}/`)) return null;
    if (b.mutants.length !== v.mutants.length || b.mutants.some((m, i) => m.after !== v.mutants[i].after)) return null;
    return v.mutants.filter((m, i) => m.killed || b.mutants[i].killed).length;
  };
  let unionKilled = 0;
  for (const v of ownVerifies) unionKilled += withBob(v) ?? v.score.killed;
  summary.unionKilled = unionKilled;
  const verifyRows = verifies
    .filter(v => !v.spec.startsWith('tests/bob/'))
    .map(v => {
      const wb = withBob(v);
      const sus = v.suspects ?? [];
      const susTests = [...new Set(sus.map(x => x.test))];
      return `<tr><td><b>${esc(v.component)}</b><div class="muted small"><code>${esc(v.spec)}</code></div></td><td class="num">${v.score.killed} / ${v.score.total}</td><td class="num">${wb === null ? '<span class="muted">–</span>' : `<span class="${wb > v.score.killed ? 'good' : ''}">${wb} / ${v.score.total}</span>`}</td><td class="num">${v.unproven.length}</td><td class="num ${susTests.length ? 'warn' : ''}">${susTests.length ? '🚩 ' + susTests.length : '0'}</td></tr>${
        susTests.length
          ? `<tr class="sub"><td colspan="5">${sus
              .filter((x, i) => sus.findIndex(y => y.test === x.test) === i)
              .map(
                x =>
                  `<div class="suspect">🚩 “${esc(x.test)}” says <b>${esc(x.word)}</b>, yet still passes with <code>${esc(x.identifier)}</code> removed <span class="muted">(${esc(x.op)}, line ${x.line})</span></div>`
              )
              .join('')}</td></tr>`
          : ''
      }`;
    })
    .join('');
  const verifySection = verifies.length
    ? `<h2>Prove it: <code>testgen verify</code></h2>
<p class="lede">No hand-planted bugs here. <code>verify</code> derives mutants from each component's source (callback not called, condition inverted, guard removed, off by one…), re-runs the suite against each one, and reports tests that never fail (<b>unproven</b>) and tests whose title names something a surviving mutant deleted (<b>🚩 suspect</b>). A surviving mutant can be equivalent, so a low score is a prompt to look, not a verdict.</p>
<div class="card"><table><thead><tr><th>Suite</th><th>Mutants killed</th><th>+ Bob's tests</th><th>Unproven tests</th><th>Suspects</th></tr></thead><tbody>${verifyRows}</tbody></table></div>`
    : '';

  const gapSection =
    opts.gap && gapGen && gapBob
      ? (() => {
          const union = gapGen.results.map((r, i) => r.caught || !!gapBob.results[i]?.caught);
          const rows = gapGen.results
            .map(
              (r, i) =>
                `<tr><td>${esc(r.description)}</td><td class="num">${r.caught ? '<span class="good">caught</span>' : '<span class="warn">missed</span>'}</td><td class="num">${gapBob.results[i]?.caught ? '<span class="good">caught</span>' : '<span class="warn">missed</span>'}</td></tr>`
            )
            .join('');
          return `<h2>IBM Bob fills the gaps</h2>
<p class="lede">TestGenAI left ${esc(opts.gap!.component)}'s layout criteria as honest <code>test.fixme()</code>. These bugs were planted <i>before</i> Bob wrote tests for those criteria. Generated: ${gapGen.caught}/${gapGen.total}. Bob: ${gapBob.caught}/${gapBob.total}. Together: <b>${union.filter(Boolean).length}/${union.length}</b>.</p>
<div class="card"><table><thead><tr><th>Planted bug in ${esc(opts.gap!.component)}</th><th>Generated tests</th><th>Bob's tests</th></tr></thead><tbody>${rows}</tbody></table></div>`;
        })()
      : '';

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>TestGenAI Report</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap">
<style>
:root{--bg:#f7f7f5;--card:#fff;--ink:#1b1b1a;--muted:#6b6b66;--line:#e4e3de;--accent:#0f62fe;--good:#1f7a3f;--bad:#b3261e;--pend:#8a6d00;--chip:#eef3ff}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){color-scheme:dark;--bg:#141413;--card:#1d1d1b;--ink:#ecebe6;--muted:#a3a29b;--line:#34332f;--accent:#78a9ff;--good:#6fdc8c;--bad:#ff8389;--pend:#f1c21b;--chip:#1c2a4a}}
:root[data-theme="dark"]{color-scheme:dark;--bg:#141413;--card:#1d1d1b;--ink:#ecebe6;--muted:#a3a29b;--line:#34332f;--accent:#78a9ff;--good:#6fdc8c;--bad:#ff8389;--pend:#f1c21b;--chip:#1c2a4a}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 "IBM Plex Sans",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
main{max-width:1040px;margin:0 auto;padding:32px 16px 64px}
h1{font-size:28px;margin:0 0 4px;letter-spacing:-.01em}
.claim{font-size:17px;font-weight:600;margin:0 0 8px}
.lede{color:var(--muted);margin:0 0 24px;max-width:720px}
h2{font-size:18px;margin:36px 0 12px}
h4{margin:16px 0 8px;font-size:14px}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(128px,1fr));gap:12px}
.tile{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:14px 16px}
.tile-label{font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.05em}
.tile-value{font-size:28px;font-weight:650;margin-top:2px;font-variant-numeric:tabular-nums}
.tile-sub{font-size:13px;color:var(--muted)}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;overflow-x:auto}
table{width:100%;border-collapse:collapse}
th,td{text-align:left;padding:8px 12px;border-top:1px solid var(--line);vertical-align:top;font-size:14px}
thead th{border-top:0;color:var(--muted);font-weight:600;font-size:12px;text-transform:uppercase;letter-spacing:.04em}
.num{font-variant-numeric:tabular-nums;white-space:nowrap}
.good{color:var(--good);font-weight:600}
.muted{color:var(--muted)}.small{font-size:12px}
.bar-cell{width:40%}.bar-cell .bar{display:block}
tr.sub td{border-top:0;padding-top:0}
.suspect{font-size:13px;padding:4px 0 4px 10px;border-left:3px solid var(--bad);margin:4px 0}
.warn{color:var(--bad);font-weight:600}
.note{color:var(--muted)}
.comp{background:var(--card);border:1px solid var(--line);border-radius:10px;margin:8px 0}
.comp summary{cursor:pointer;display:flex;align-items:center;gap:12px;padding:12px 16px;flex-wrap:wrap}
.comp-name{font-weight:600;min-width:110px}
.bar{flex:1;min-width:80px;height:6px;background:var(--line);border-radius:3px;overflow:hidden}
.bar span{display:block;height:100%;background:var(--accent)}
.comp-stat{color:var(--muted);font-size:13px;font-variant-numeric:tabular-nums}
.comp-body{padding:0 16px 16px;overflow-x:auto}
.crit{width:60%}
.chip{display:inline-block;padding:1px 8px;border-radius:999px;font-size:12px;white-space:nowrap}
.chip-rule{background:var(--chip);color:var(--accent);font-family:ui-monospace,Menlo,monospace}
.chip-pending{border:1px dashed var(--pend);color:var(--pend)}
.res{white-space:nowrap;font-size:13px}
.res-passed{color:var(--good)}.res-failed{color:var(--bad);font-weight:600}.res-pending,.res-not-run{color:var(--muted)}
.bugs{list-style:none;padding:0;margin:0}
.bugs li{padding:6px 0;border-top:1px solid var(--line);font-size:14px}
.bug-mark{display:inline-block;min-width:58px;font-size:12px;font-weight:600;text-transform:uppercase}
.caught .bug-mark{color:var(--good)}.missed .bug-mark{color:var(--bad)}
.by{color:var(--muted);font-size:13px;margin-left:62px}
footer{margin-top:40px;color:var(--muted);font-size:13px}
code{font-family:"IBM Plex Mono",ui-monospace,Menlo,monospace;font-size:13px}
</style>
</head>
<body>
<main>
<h1>TestGenAI Report</h1>
<p class="claim">AI-written tests can lie. TestGenAI makes every test prove itself.</p>
<p class="lede">Every acceptance criterion becomes either a Playwright assertion derived by a named rule, or an explicit <code>test.fixme()</code>. Planted bugs show whether the passing tests would actually fail on broken code.</p>

<div class="tiles">
${tile('Components', String(summary.components), 'with user stories')}
${tile('Criteria', String(summary.criteria), 'acceptance criteria')}
${tile('Asserted', String(summary.asserted), `${pct(summary.asserted, summary.criteria)}% · rest pending`)}
${tile('Passing', `${summary.passed}`, summary.failed ? `${summary.failed} failed` : '0 failed')}
${tile('Bugs caught', `${summary.bugsCaught}/${summary.bugsPlanted}`, 'planted, one at a time')}
${summary.verifyTotal ? tile('Mutants killed', `${summary.verifyKilled}/${summary.verifyTotal}`, `${summary.unproven} unproven · ${summary.suspects} suspect`) : ''}
${summary.verifyTotal && summary.unionKilled > summary.verifyKilled ? tile('+ Bob\'s tests', `${summary.unionKilled}/${summary.verifyTotal}`, 'same mutants, either suite') : ''}
</div>

${greenSection}

${
  heldout.length
    ? `<h2>Held-out rounds</h2>
<p class="lede">IBM Bob wrote each component and its story without reading the generator, with the rules frozen. These are the numbers before any fix.</p>
<div class="card"><table><thead><tr><th>Round</th><th>Component</th><th>Correct</th><th>Pending</th><th>Wrong</th><th>What we learned</th></tr></thead><tbody>${heldoutRows}</tbody></table></div>`
    : ''
}

${verifySection}

${gapSection}

<h2>Components</h2>
${componentBlocks}

<footer>Generated by <code>testgen report</code> from the committed specs, <code>reports/results.json</code> and <code>reports/mutation-*.json</code>, <code>reports/verify-*.json</code> and <code>reports/heldout.json</code>.</footer>
</main>
</body>
</html>
`;
  return { html, summary };
}

export function writeReport(opts: ReportOptions): Record<string, number> {
  const { html, summary } = buildReport(opts);
  fs.mkdirSync(path.dirname(opts.out), { recursive: true });
  fs.writeFileSync(opts.out, html, 'utf-8');
  return summary;
}
