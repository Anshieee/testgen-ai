#!/usr/bin/env node

import * as fs from 'fs';
import * as path from 'path';
import { TestGenerator } from './test-generator';
import { writeReport } from './report';
import { deriveMutants, formatVerifyMarkdown, parseVerifyArgs, verify } from './auto-mutate';

const args = process.argv.slice(2);

async function main() {
  const isMarkdownVerify = args[0] === 'verify' && args.some((a, i) => a === '--format' && args[i + 1] === 'markdown');
  if (!isMarkdownVerify) {
    console.log('\nTestGenAI - Playwright tests from React components + user stories\n');
  }
  
  const command = args[0];
  
  if (!command || command === '--help' || command === '-h') {
    showHelp();
    return;
  }

  if (command === 'generate' || command === 'gen') {
    await handleGenerate();
  } else if (command === 'batch') {
    await handleBatch();
  } else if (command === 'verify') {
    handleVerify();
  } else if (command === 'report') {
    handleReport();
  } else if (command === 'version' || command === '-v') {
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '../package.json'), 'utf-8'));
    console.log(`TestGenAI v${pkg.version}`);
  } else {
    console.error(`❌ Unknown command: ${command}`);
    showHelp();
    process.exit(1);
  }
}

async function handleGenerate() {
  const componentPath = args[1];
  const storyPath = args[2];
  const outputDir = args[3] || 'tests/e2e';
  
  if (!componentPath || !storyPath) {
    console.error('❌ Usage: testgen generate <component-path> <story-path> [output-dir]');
    console.error('\nExample: testgen generate src/Button.tsx stories/Button.story.md');
    process.exit(1);
  }
  
  if (!fs.existsSync(componentPath)) {
    console.error(`❌ Component file not found: ${componentPath}`);
    process.exit(1);
  }
  
  if (!fs.existsSync(storyPath)) {
    console.error(`❌ Story file not found: ${storyPath}`);
    process.exit(1);
  }
  
  try {
    console.log(`📝 Generating tests for ${path.basename(componentPath)}...`);
    const generator = new TestGenerator(outputDir);
    const result = await generator.generateTestsForComponent(componentPath, storyPath);
    
    console.log(`✅ Tests generated successfully!\n`);
    console.log(`📄 File: ${result.fileName}`);
    console.log(`🧪 Tests: ${result.testCount}`);
    console.log(`📍 Location: ${path.resolve(outputDir, result.fileName)}\n`);
  } catch (error) {
    console.error('❌ Error generating tests:', error);
    process.exit(1);
  }
}

async function handleBatch() {
  const componentDir = args[1] || 'src/components';
  const storyDir = args[2] || 'stories';
  const outputDir = args[3] || 'tests/e2e';
  
  if (!fs.existsSync(componentDir)) {
    console.error(`❌ Component directory not found: ${componentDir}`);
    process.exit(1);
  }
  
  if (!fs.existsSync(storyDir)) {
    console.error(`❌ Story directory not found: ${storyDir}`);
    process.exit(1);
  }
  
  try {
    console.log(`📁 Batch generating tests from ${componentDir}...\n`);
    const generator = new TestGenerator(outputDir);
    const results = await generator.generateBatchTests(componentDir, storyDir);
    
    if (results.length === 0) {
      console.log('⚠️  No tests generated. Check that story files match component names.\n');
      return;
    }
    
    console.log(`\n✅ Batch generation complete!\n`);
    console.log(`📊 Summary:`);
    console.log(`   Components processed: ${results.length}`);
    console.log(`   Total tests generated: ${results.reduce((sum, r) => sum + r.testCount, 0)}`);
    console.log(`   Location: ${path.resolve(outputDir)}\n`);
  } catch (error) {
    console.error('❌ Error during batch generation:', error);
    process.exit(1);
  }
}

function handleVerify() {
  let opts;
  try {
    opts = parseVerifyArgs(args.slice(1));
  } catch (err) {
    console.error(`❌ ${err instanceof Error ? err.message : String(err)}`);
    console.error('Usage: testgen verify <Component> [testDir] [--file <path>] [--spec <path>] [--max <n>] [--out <path>] [--test-cmd <cmd>] [--dry-run] [--fail-on-suspect]');
    process.exit(1);
  }
  if (!opts.component) {
    console.error('❌ Usage: testgen verify <Component> [testDir] [--file <path>] [--spec <path>] [--dry-run]');
    process.exit(1);
  }
  const targetFile = opts.componentFile
    ? path.resolve(process.cwd(), opts.componentFile)
    : path.join(process.cwd(), 'examples', `${opts.component}.tsx`);
  if (!fs.existsSync(targetFile)) {
    console.error(`❌ Component file not found: ${targetFile}`);
    process.exit(1);
  }
  if (opts.dryRun) {
    const src = fs.readFileSync(targetFile, 'utf-8');
    const mutants = deriveMutants(src, opts.max);
    const rel = path.relative(process.cwd(), targetFile) || targetFile;
    if (opts.format === 'markdown') {
      const esc = (s: string) => s.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
      console.log(`### TestGenAI Verify Dry Run: \`${esc(opts.component)}\`\n`);
      console.log(`${mutants.length} mutant(s) derived from \`${esc(rel)}\`.\n`);
      if (mutants.length) {
        console.log('| # | Operator | Line | Change |');
        console.log('| --- | --- | --- | --- |');
        for (const m of mutants) {
          console.log(`| #${m.id} | ${esc(m.op)} | ${m.line} | \`${esc(m.before)}\` -> \`${esc(m.after)}\` |`);
        }
      }
      return;
    }
    console.log(`🧬 Dry run: ${mutants.length} mutant(s) derived from ${rel}\n`);
    for (const m of mutants) {
      console.log(`  #${m.id} [${m.op}] line ${m.line}: ${m.before}  ->  ${m.after}`);
    }
    console.log('');
    return;
  }
  const specLabel = opts.specFile ?? `${opts.testDir}/${opts.component}.spec.ts`;
  const isMd = opts.format === 'markdown';
  if (!isMd) {
    console.log(`🧬 Verifying ${specLabel} against mutants derived from ${path.relative(process.cwd(), targetFile) || targetFile}\n`);
  }
  const result = verify({
    root: process.cwd(),
    component: opts.component,
    testDir: opts.testDir,
    componentFile: opts.componentFile,
    specFile: opts.specFile,
    testCmd: opts.testCmd,
    max: opts.max,
    log: isMd ? () => {} : s => console.log('  ' + s)
  });
  const suffix = opts.testDir === 'tests/e2e' ? '' : `-${path.basename(opts.testDir)}`;
  const out = opts.out ?? path.join('reports', `verify-${opts.component}${suffix}.json`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(result, null, 2));
  if (isMd) {
    console.log(formatVerifyMarkdown(result));
  } else {
    console.log(`\n   ${result.score.killed}/${result.score.total} mutants killed`);
    if (result.unproven.length) {
      console.log(`   ⚠️  ${result.unproven.length} passing test(s) killed no mutant (unproven):`);
      result.unproven.forEach(t => console.log(`      - ${t}`));
    }
    if (result.suspects.length) {
      console.log(`   🚩 ${new Set(result.suspects.map(x => x.test)).size} passing test(s) claim something a surviving mutant deleted:`);
      for (const x of result.suspects) {
        console.log(`      - "${x.test}" says "${x.word}", but still passes with \`${x.identifier}\` removed (mutant #${x.mutant}, ${x.op}, line ${x.line})`);
      }
    }
    console.log(`   Report: ${out}\n`);
  }
  if (opts.failOnSuspect && result.suspects.length > 0) {
    process.exit(1);
  }
}

function handleReport() {
  const out = args[1] || 'reports/index.html';
  const summary = writeReport({
    specDir: 'tests/e2e',
    resultsPath: 'reports/results.json',
    mutationPath: 'reports/mutation-generated.json',
    heldoutPath: 'reports/heldout.json',
    baselinePath: 'reports/mutation-baseline.json',
    verifyDir: 'reports',
    gap: {
      component: 'Pagination',
      generatedPath: 'reports/mutation-pagination-generated.json',
      bobPath: 'reports/mutation-pagination-bob.json'
    },
    out
  });
  console.log(`📊 Report: ${path.resolve(out)}`);
  console.log(
    `   ${summary.components} components · ${summary.criteria} criteria · ${summary.asserted} asserted · ` +
      `${summary.passed} passed · ${summary.failed} failed · ${summary.pending} pending · ` +
      `${summary.bugsCaught}/${summary.bugsPlanted} planted bugs caught\n`
  );
}

function showHelp() {
  console.log(`
Usage: testgen <command> [options]

Commands:
  generate <component> <story> [output]   Generate tests for a single component
  batch [components] [stories] [output]   Generate tests in batch mode
  verify <Component> [testDir] [flags]    Auto-derived mutants: which tests catch real bugs
  report [out.html]                       HTML report: criteria, rules, results, bugs caught
  version, -v                             Show version
  help, -h                                Show this help

Verify flags:
  --file <path>                           Mutate a specific component file (outside examples/)
  --spec <path>                           Verify against a specific Playwright spec file
  --max <n>                               Max mutants to derive/run (default: 30)
  --out <path>                            JSON report output path
  --format <text|markdown>                Output format (default: text)
  --test-cmd <cmd>                        Custom Playwright/test command (must write JSON to PLAYWRIGHT_JSON_OUTPUT_NAME)
  --dry-run                               List derived mutants without running Playwright
  --fail-on-suspect                       Exit with code 1 if any passing test is flagged as suspect

Examples:
  testgen generate src/Button.tsx stories/Button.story.md
  testgen batch src/components stories tests/e2e
  testgen verify Counter tests/r4 --max 24
  testgen verify Counter --dry-run --format markdown
  testgen verify MyModal --file src/MyModal.tsx --dry-run

Environment Variables:
  TESTGEN_FIXTURES                        Harness fixtures file (default: harness/fixtures.tsx)
  TESTGEN_MAX_MUTANTS                     Default max mutants for verify (default: 30)
  TESTGEN_VERIFY_WORKERS                  Playwright workers for verify (default: 2)
`);
}

main().catch(error => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});
