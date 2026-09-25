#!/usr/bin/env node

import * as fs from 'fs';
import * as path from 'path';
import { TestGenerator } from './test-generator';
import { BobAgent } from './bob-agent';

const args = process.argv.slice(2);

async function main() {
  console.log('\n🚀 TestGenAI - AI-Powered Test Generation for React Components\n');
  
  const command = args[0];
  
  if (!command || command === '--help' || command === '-h') {
    showHelp();
    return;
  }

  if (command === 'generate' || command === 'gen') {
    await handleGenerate();
  } else if (command === 'batch') {
    await handleBatch();
  } else if (command === 'health') {
    await handleHealth();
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

async function handleHealth() {
  console.log('🔍 Checking Bob 2.0 API availability...\n');
  const bobAgent = new BobAgent();
  const available = await bobAgent.isAvailable();
  
  if (available) {
    console.log('✅ Bob 2.0 API is available');
    console.log('   Advanced test generation enabled\n');
  } else {
    console.log('⚠️  Bob 2.0 API is not configured');
    console.log('   Using fallback test generation');
    console.log('   Set BOB_API_KEY to enable advanced features\n');
  }
}

function showHelp() {
  console.log(`
Usage: testgen <command> [options]

Commands:
  generate <component> <story> [output]   Generate tests for a single component
  batch [components] [stories] [output]   Generate tests in batch mode
  health                                   Check Bob 2.0 API status
  version, -v                              Show version
  help, -h                                 Show this help

Examples:
  testgen generate src/Button.tsx stories/Button.story.md
  testgen batch src/components stories tests/e2e
  testgen health

Environment Variables:
  BOB_API_KEY                              IBM Bob 2.0 API key
  BOB_API_BASE_URL                         Bob API endpoint (default: https://api.ibm.com/bob)
  DEBUG                                    Enable debug logging

Documentation:
  https://github.com/yourusername/testgen-ai
`);
}

main().catch(error => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});
