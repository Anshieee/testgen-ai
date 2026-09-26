#!/usr/bin/env node

import * as fs from 'fs';
import * as path from 'path';
import { TestGenerator } from './test-generator';
import { writeReport } from './report';
import { verify } from './auto-mutate';

const args = process.argv.slice(2);

async function main() {
  console.log('\nTestGenAI - Playwright tests from React components + user stories\n');
  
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
  const component = args[1];
  const testDir = args[2] || 'tests/e2e';
  const max = Number(process.env.TESTGEN_MAX_MUTANTS || 30);
  if (!component) {
    console.error('❌ Usage: testgen verify <Component> [testDir]');
    process.exit(1);
  }
  console.log(`🧬 Verifying ${testDir}/${component}.spec.ts against mutants derived from examples/${component}.tsx\n`);
  const result = verify({ root: process.cwd(), component, testDir, max, log: s => console.log('  ' + s) });
  const suffix = testDir === 'tests/e2e' ? '' : `-${path.basename(testDir)}`;
  const out = path.join('reports', `verify-${component}${suffix}.json`);
  fs.mkdirSync('reports', { recursive: true });
  fs.writeFileSync(out, JSON.stringify(result, null, 2));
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
  verify <Component> [testDir]             Auto-derived mutants: which tests catch real bugs
  report [out.html]                        HTML report: criteria, rules, results, bugs caught
  version, -v                              Show version
  help, -h                                 Show this help

Examples:
  testgen generate src/Button.tsx stories/Button.story.md
  testgen batch src/components stories tests/e2e

Environment Variables:
  TESTGEN_FIXTURES                         Harness fixtures file (default: harness/fixtures.tsx)
`);
}

main().catch(error => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});
