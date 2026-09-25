import { BobAgent } from './bob-agent';
import { ComponentParser } from './component-parser';
import * as fs from 'fs';

async function testBobIntegration() {
  console.log('\n🔧 Testing Bob 2.0 Integration\n');
  
  // Test 1: Check environment
  console.log('1️⃣  Environment Check:');
  const apiKey = process.env.BOB_API_KEY;
  const apiUrl = process.env.BOB_API_BASE_URL;
  console.log(`   API Key loaded: ${apiKey ? '✅' : '❌'}`);
  console.log(`   Key length: ${apiKey?.length || 0} chars`);
  console.log(`   API URL: ${apiUrl || 'default'}\n`);
  
  // Test 2: Initialize Bob Agent
  console.log('2️⃣  Bob Agent Initialization:');
  const bob = new BobAgent();
  console.log('   ✅ Bob Agent created\n');
  
  // Test 3: Parse example component
  console.log('3️⃣  Parse Example Component:');
  const parser = new ComponentParser();
  const component = parser.parseComponent('examples/Button.tsx');
  console.log(`   Component: ${component.name}`);
  console.log(`   Props: ${component.props.length}`);
  console.log(`   Handlers: ${component.handlers.length}\n`);
  
  // Test 4: Test generation with Bob
  console.log('4️⃣  Generate Tests with Bob:');
  const userStory = {
    title: 'Button Component',
    description: 'A reusable button',
    acceptanceCriteria: ['renders', 'is clickable', 'handles disabled state']
  };
  
  const componentCode = fs.readFileSync('examples/Button.tsx', 'utf-8');
  const response = await bob.generateTests({
    componentCode,
    componentAnalysis: component,
    userStory
  });
  
  console.log(`   ✅ Tests generated`);
  console.log(`   Test count: ${response.testCases.length}`);
  console.log(`   Test cases: ${response.testCases.join(', ')}\n`);
  console.log('5️⃣  Generated Test Code Sample:');
  console.log(response.testCode.split('\n').slice(0, 15).join('\n'));
  console.log('\n   ... (full test saved to file)\n');
}

testBobIntegration().catch(err => {
  console.error('❌ Error:', err.message);
});
