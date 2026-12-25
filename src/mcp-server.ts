#!/usr/bin/env node
/**
 * TestGenAI as an MCP server (stdio), so an agent such as IBM Bob can call it
 * as a tool:
 *
 *   testgen_analyze   what TestGenAI can see in a component (write testable stories)
 *   testgen_generate  story -> Playwright spec; per-criterion rule or pending
 *   testgen_run       run a component's generated spec, summarize pass/fail
 *
 * Configured for Bob in .bob/mcp.json. Paths are resolved against the project
 * root (the parent of this file's directory), whatever the launch directory.
 */
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { spawn, ChildProcess } from 'child_process';
import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { spawnSync } from 'child_process';
import type * as ParserMod from './component-parser';
import type * as GeneratorMod from './test-generator';
import type * as FixturesMod from './fixture-reader';

/**
 * Load TestGenAI's modules fresh on every tool call. The server is a
 * long-lived process: without this it keeps serving the rules it compiled
 * at startup even after src/ changes (found in held-out round 6, where
 * Bob's server was running rules older than the frozen tag).
 */
function fresh<T>(mod: string): T {
  const self = path.resolve(__filename);
  for (const k of Object.keys(require.cache)) {
    if (k.startsWith(__dirname + path.sep) && path.resolve(k) !== self) delete require.cache[k];
  }
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  return require(mod) as T;
}

/** The commit the rules come from, plus "+changes" when src/ is dirty. */
function rulesVersion(): string {
  const cwd = path.resolve(__dirname, '..');
  const sha = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd, encoding: 'utf-8' }).stdout?.trim();
  if (!sha) return 'unknown';
  const dirty = spawnSync('git', ['status', '--porcelain', '--', 'src'], { cwd, encoding: 'utf-8' }).stdout?.trim();
  return dirty ? `${sha}+changes` : sha;
}

// stdout carries the MCP protocol; anything else must go to stderr.
console.log = (...a: unknown[]) => console.error(...a);

const ROOT = process.env.TESTGEN_ROOT ?? path.resolve(__dirname, '..');
process.chdir(ROOT);

// ---------------------------------------------------------------------------
// Keep the harness dev server warm. Playwright reuses a server that is already
// listening (reuseExistingServer), so after the first start a run takes
// seconds instead of waiting for Vite to boot inside a tool-call timeout.
// ---------------------------------------------------------------------------
const HARNESS_URL = process.env.TESTGEN_HARNESS_URL ?? 'http://localhost:5173';
let vite: ChildProcess | null = null;
let warming: Promise<boolean> | null = null;

async function harnessUp(): Promise<boolean> {
  try {
    const r = await fetch(HARNESS_URL, { signal: AbortSignal.timeout(2000) });
    return r.ok;
  } catch {
    return false;
  }
}

function warmHarness(): Promise<boolean> {
  if (warming) return warming;
  warming = (async () => {
    if (await harnessUp()) return true;
    vite = spawn('npx', ['vite'], { cwd: ROOT, stdio: ['ignore', 'ignore', 'pipe'], env: process.env });
    vite.stderr?.on('data', d => console.error(`[vite] ${String(d).trim()}`));
    vite.on('exit', () => {
      vite = null;
      warming = null;
    });
    for (let i = 0; i < 120; i++) {
      if (await harnessUp()) return true;
      await new Promise(r => setTimeout(r, 500));
    }
    return false;
  })();
  return warming;
}

const stopHarness = () => vite?.kill();
process.on('exit', stopHarness);
// The client closing stdin ends the session: stop the dev server we started and exit.
process.stdin.on('end', () => process.exit(0));
process.stdin.on('close', () => process.exit(0));
process.on('SIGTERM', () => {
  stopHarness();
  process.exit(0);
});

function componentPaths(component: string, story?: string): { tsx: string; story: string; name: string } {
  const tsx = component.endsWith('.tsx') ? component : path.join('examples', `${component}.tsx`);
  const name = path.basename(tsx, '.tsx');
  const storyPath = story ?? path.join(path.dirname(tsx), `${name}.story.md`);
  if (!fs.existsSync(tsx)) throw new Error(`component not found: ${tsx}`);
  return { tsx, story: storyPath, name };
}

const text = (s: string) => ({ content: [{ type: 'text' as const, text: s }] });
const fail = (e: unknown) => ({ ...text(`Error: ${e instanceof Error ? e.message : String(e)}`), isError: true });

const server = new McpServer({ name: 'testgen-ai', version: '0.2.1' });

server.registerTool(
  'testgen_analyze',
  {
    title: 'Analyze a React component',
    description:
      'Show what TestGenAI can ground assertions in for a component: data-testids, which element fires which callback or state change, conditionally rendered elements, state-dependent text/classes/aria, and the harness fixture variants. Use it before writing acceptance criteria so they are concrete and testable.',
    inputSchema: { component: z.string().describe('Component name in examples/ (e.g. "Rating") or a path to a .tsx file') }
  },
  async ({ component }) => {
    try {
      const { tsx, name } = componentPaths(component);
      const { ComponentParser } = fresh<typeof ParserMod>('./component-parser');
      const { readFixtures, clearFixtureCache } = fresh<typeof FixturesMod>('./fixture-reader');
      const a = new ComponentParser().parseComponent(tsx);
      const lines: string[] = [`# ${name}`, ''];
      lines.push(`Props: ${a.props.map(p => `${p.name}${p.optional ? '?' : ''}: ${p.type}`).join('; ') || '(none)'}`);
      lines.push(`State: ${Object.entries(a.jsx.setters).map(([s, set]) => `${s} (${set})`).join(', ') || '(none)'}`);
      lines.push(`Callbacks: ${a.callbacks.map(c => c.name).join(', ') || '(none)'}`, '', '## Elements');
      for (const e of a.jsx.elements) {
        const id = e.testId ? (e.testId.dynamic ? `${e.testId.prefix}* (one per item)` : e.testId.raw) : null;
        if (!id && !e.attrs.role) continue;
        const bits: string[] = [`<${e.tag}> ${id ?? `role=${e.attrs.role}`}`];
        for (const [ev, info] of Object.entries(e.events)) {
          const effects = [...info.setters, ...info.callbacks];
          if (effects.length) bits.push(`${ev} -> ${effects.join(', ')}`);
        }
        if (e.conditions.length) bits.push(`rendered when ${e.conditions.join(' && ')}`);
        if (e.ownInterpolations.length) bits.push(`shows {${e.ownInterpolations.join('}, {')}}`);
        if (e.classLiterals.length) bits.push(`class ${e.classLiterals.map(c => `'${c.cls}' when ${c.cond}`).join(', ')}`);
        const aria = Object.keys(e.attrs).filter(k => k.startsWith('aria-'));
        if (aria.length) bits.push(aria.join(', '));
        if (e.attrs.disabled) bits.push(`disabled=${e.attrs.disabled}`);
        lines.push(`- ${bits.join(' | ')}`);
      }
      clearFixtureCache();
      const fx = readFixtures()[name];
      lines.push('', '## Harness variants');
      if (fx?.variants.length) for (const v of fx.variants) lines.push(`- ${v.name}: ${JSON.stringify(v.props)}`);
      else lines.push('- none yet: testgen_generate will derive them from the prop types');
      return text(lines.join('\n'));
    } catch (e) {
      return fail(e);
    }
  }
);

server.registerTool(
  'testgen_generate',
  {
    title: 'Generate Playwright tests from a user story',
    description:
      "Turn a component's acceptance criteria (Component.story.md) into a Playwright spec. Every criterion becomes either a real assertion, labelled with the rule that grounds it in the component code, or test.fixme() when TestGenAI cannot prove it. Harness fixtures are derived from prop types if the component has none.",
    inputSchema: {
      component: z.string().describe('Component name in examples/ or a path to a .tsx file'),
      story: z.string().optional().describe('Path to the .story.md (defaults to <Component>.story.md next to it)')
    }
  },
  async ({ component, story }) => {
    try {
      const p = componentPaths(component, story);
      if (!fs.existsSync(p.story)) throw new Error(`story not found: ${p.story}`);
      const { TestGenerator } = fresh<typeof GeneratorMod>('./test-generator');
      const gen = new TestGenerator('tests/e2e');
      const r = await gen.generateTestsForComponent(p.tsx, p.story);
      const rows: string[] = [];
      const re = /\/\/ derived by rule: ([\w-]+)\n\s*test\('((?:\\'|[^'])*)'|test\.fixme\('((?:\\'|[^'])*)'/g;
      for (const m of r.content.matchAll(re)) {
        if (m[1]) rows.push(`ASSERTED [${m[1]}]  ${m[2].replace(/\\'/g, "'")}`);
        else rows.push(`PENDING  ${m[3].replace(/\\'/g, "'")}`);
      }
      const head = [
        `Wrote tests/e2e/${r.fileName} in ${r.durationMs} ms (rules at ${rulesVersion()})`,
        `${r.implemented.length} of ${r.implemented.length + r.deferred.length} criteria asserted, ${r.deferred.length} pending (test.fixme).`,
        gen.lastFixture?.added ? `Added harness fixtures from prop types: variants ${gen.lastFixture.variants.join(', ')}.` : null,
        '',
        ...rows,
        '',
        'PENDING criteria are not faked. To cover one, reword it to name the element and the observable result (see testgen_analyze), or write that test by hand.'
      ].filter((l): l is string => l !== null);
      return text(head.join('\n'));
    } catch (e) {
      return fail(e);
    }
  }
);


/** spawn() as a promise, sending MCP progress notifications while it runs. */
function runAsync(
  cmd: string,
  args: string[],
  env: NodeJS.ProcessEnv,
  extra: { _meta?: { progressToken?: string | number }; sendNotification?: (n: any) => Promise<void> },
  timeoutMs = 120_000,
  label = 'running Playwright'
): Promise<{ stdout: string; stderr: string; code: number | null }> {
  return new Promise(resolve => {
    const child = spawn(cmd, args, { cwd: ROOT, env });
    let stdout = '';
    let stderr = '';
    child.stdout?.on('data', d => (stdout += String(d)));
    child.stderr?.on('data', d => (stderr += String(d)));
    const token = extra?._meta?.progressToken;
    let tick = 0;
    const timer = setInterval(() => {
      tick++;
      if (token !== undefined && extra.sendNotification) {
        extra
          .sendNotification({
            method: 'notifications/progress',
            params: { progressToken: token, progress: tick, message: `${label} (${tick * 5}s)` }
          })
          .catch(() => {});
      }
    }, 5000);
    const kill = setTimeout(() => child.kill('SIGTERM'), timeoutMs);
    child.on('close', code => {
      clearInterval(timer);
      clearTimeout(kill);
      resolve({ stdout, stderr, code });
    });
  });
}

server.registerTool(
  'testgen_run',
  {
    title: 'Run the generated tests',
    description:
      "Run a component's generated Playwright spec against the harness and summarize passed, failed and pending tests, with the first lines of each failure.",
    inputSchema: { component: z.string().describe('Component name, e.g. "Rating"') }
  },
  async ({ component }, extra) => {
    try {
      const name = path.basename(component, '.tsx');
      const spec = path.join('tests', 'e2e', `${name}.spec.ts`);
      if (!fs.existsSync(spec)) throw new Error(`no spec yet: run testgen_generate for ${name} first`);
      if (!(await warmHarness())) throw new Error(`the harness dev server did not start at ${HARNESS_URL}`);
      const out = path.join(os.tmpdir(), `testgen-run-${name}-${Date.now()}.json`);
      // Run asynchronously: spawnSync froze the server for the whole run, so
      // it could not answer the client, and IBM Bob timed the call out.
      // Per-test and global caps keep the answer inside a client timeout
      // even when tests fail slowly; progress notifications keep it alive.
      const res = await runAsync(
        'npx',
        ['playwright', 'test', spec, '--reporter=json', '--workers=4', '--timeout=10000', '--global-timeout=45000', `--output=${path.join(os.tmpdir(), 'testgen-run-artifacts')}`],
        { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: out },
        extra
      );
      if (!fs.existsSync(out)) {
        throw new Error(`playwright did not produce a report:\n${(res.stderr || res.stdout || '').slice(-1500)}`);
      }
      const report = JSON.parse(fs.readFileSync(out, 'utf-8'));
      const tally = { passed: 0, failed: 0, pending: 0 };
      const failures: string[] = [];
      const walk = (s: any) => {
        (s.suites ?? []).forEach(walk);
        for (const sp of s.specs ?? []) {
          for (const t of sp.tests) {
            const last = t.results[t.results.length - 1];
            if (t.status === 'skipped') tally.pending++;
            else if (last?.status === 'passed') tally.passed++;
            else {
              tally.failed++;
              const msg = String(last?.error?.message ?? '')
                .replace(/\x1b\[[0-9;]*m/g, '')
                .split('\n')
                .filter(Boolean)
                .slice(0, 4)
                .join(' | ');
              failures.push(`FAILED  ${sp.title}\n        ${msg}`);
            }
          }
        }
      };
      walk(report);
      return text([`${name}: ${tally.passed} passed, ${tally.failed} failed, ${tally.pending} pending (fixme)`, ...failures].join('\n'));
    } catch (e) {
      return fail(e);
    }
  }
);

server.registerTool(
  'testgen_verify',
  {
    title: 'Prove the tests: mutate the component and flag tests that prove nothing',
    description:
      "Derive mutants from a component's source (callback not called, handler removed, condition inverted, guard removed, off by one, rendered value dropped...), run its spec against each one, and report: mutants killed, UNPROVEN tests (pass on every mutant, so they would stay green on broken code) and SUSPECT tests (the title names something a surviving mutant deleted, e.g. 'reaches the maximum' still passing with `max` removed). Use it to audit a suite before trusting it. The component file is always restored.",
    inputSchema: {
      component: z.string().describe('Component name in examples/, e.g. "Counter"'),
      testDir: z.string().optional().describe('Directory holding <Component>.spec.ts (default tests/e2e)'),
      maxMutants: z.number().int().min(1).max(30).optional().describe('How many mutants to try (default 12; each one is a full spec run)')
    }
  },
  async ({ component, testDir, maxMutants }, extra) => {
    try {
      const name = path.basename(component, '.tsx');
      const dir = testDir ?? 'tests/e2e';
      if (!fs.existsSync(path.join(ROOT, 'examples', `${name}.tsx`))) throw new Error(`component not found: examples/${name}.tsx`);
      if (!fs.existsSync(path.join(ROOT, dir, `${name}.spec.ts`))) throw new Error(`no spec at ${dir}/${name}.spec.ts: run testgen_generate first`);
      if (!(await warmHarness())) throw new Error(`the harness dev server did not start at ${HARNESS_URL}`);
      const res = await runAsync(
        'npx',
        ['ts-node', '--transpile-only', 'src/cli.ts', 'verify', name, dir],
        { ...process.env, TESTGEN_MAX_MUTANTS: String(maxMutants ?? 12), TESTGEN_VERIFY_WORKERS: '4' },
        extra,
        600_000,
        'running the suite against mutants'
      );
      const suffix = dir === 'tests/e2e' ? '' : `-${path.basename(dir)}`;
      const reportPath = path.join(ROOT, 'reports', `verify-${name}${suffix}.json`);
      if (res.code !== 0 || !fs.existsSync(reportPath)) {
        throw new Error(`verify did not finish:\n${(res.stderr || res.stdout || '').slice(-1500)}`);
      }
      const r = JSON.parse(fs.readFileSync(reportPath, 'utf-8'));
      const lines = [`${name} (${dir}): ${r.score.killed}/${r.score.total} mutants killed (rules at ${rulesVersion()})`];
      const survived = r.mutants.filter((m: any) => !m.killed);
      if (survived.length) {
        lines.push('', 'SURVIVED (no test noticed):');
        for (const m of survived) lines.push(`  #${m.id} ${m.op}, line ${m.line}: ${m.after}`);
      }
      if (r.unproven.length) {
        lines.push('', 'UNPROVEN (passing, but killed no mutant):');
        for (const t of r.unproven) lines.push(`  - ${t}`);
      }
      if (r.suspects?.length) {
        lines.push('', 'SUSPECT (the title claims something a surviving mutant deleted):');
        for (const x of r.suspects) lines.push(`  🚩 "${x.test}" says "${x.word}", still passes with \`${x.identifier}\` removed (mutant #${x.mutant}, ${x.op}, line ${x.line})`);
      }
      lines.push('', `Full report: reports/verify-${name}${suffix}.json. A surviving mutant can be equivalent (no observable change), so read it before calling a test a lie.`);
      return text(lines.join('\n'));
    } catch (e) {
      return fail(e);
    }
  }
);

async function main() {
  await server.connect(new StdioServerTransport());
  console.error(`testgen-ai MCP server ready (root: ${ROOT})`);
  // Start the harness now so the first testgen_run does not pay for it.
  warmHarness().then(ok => console.error(ok ? `harness ready at ${HARNESS_URL}` : 'harness failed to start'));
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
