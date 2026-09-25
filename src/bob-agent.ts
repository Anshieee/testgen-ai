import axios, { AxiosInstance } from 'axios';
import { BobAgentRequest, BobAgentResponse, UserStory, ComponentAnalysis } from './types';
import { synthesize } from './assertion-synthesizer';
import * as dotenv from 'dotenv';

dotenv.config();

export class BobAgent {
  private apiKey: string;
  private apiBaseUrl: string;
  private client: AxiosInstance;

  constructor() {
    this.apiKey = process.env.BOB_API_KEY || '';
    this.apiBaseUrl = process.env.BOB_API_BASE_URL || 'https://api.ibm.com/bob';

    this.client = axios.create({
      baseURL: this.apiBaseUrl,
      timeout: Number(process.env.BOB_API_TIMEOUT_MS || 20000),
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      }
    });
  }

  async generateTests(request: BobAgentRequest): Promise<BobAgentResponse> {
    if (!this.apiKey) {
      return this.generateTestsLocal(request);
    }

    try {
      const prompt = this.buildPrompt(request);

      const response = await this.client.post('/v1/agents/test-generator', {
        prompt,
        componentCode: request.componentCode,
        userStory: request.userStory,
        existingTests: request.existingTests || ''
      });

      const testCode: string = response.data.testCode || '';
      if (!testCode.trim()) {
        // An empty response is a failure, not a success. Fall back rather
        // than writing an empty spec file.
        return this.generateTestsLocal(request);
      }

      return {
        testCode,
        explanation: response.data.explanation || '',
        testCases: response.data.testCases || [],
        implemented: request.userStory.acceptanceCriteria,
        deferred: [],
        source: 'bob-api',
        suggestedImprovements: response.data.suggestedImprovements || []
      };
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      console.warn(
        `  Bob API unavailable (${reason}) - using static analysis instead.`
      );
      return this.generateTestsLocal(request);
    }
  }

  private buildPrompt(request: BobAgentRequest): string {
    const { componentAnalysis, userStory } = request;

    return `You are an expert test generation specialist. Generate comprehensive Playwright E2E tests for the following React component.

The component is rendered by a harness at /?component=${componentAnalysis.name}&variant=<variant>.
Available data-testid selectors: ${componentAnalysis.testIds.map(t => (t.dynamic ? `${t.prefix}* (dynamic)` : t.raw)).join(', ')}
Callback props are recorded by the harness; read them with callNames(page) from './_helpers'.

## Component Analysis
- Name: ${componentAnalysis.name}
- Props: ${JSON.stringify(componentAnalysis.props)}
- State: ${JSON.stringify(componentAnalysis.state)}
- Callbacks: ${JSON.stringify(componentAnalysis.callbacks.map(c => c.name))}

## User Story
- Title: ${userStory.title}
- Acceptance Criteria:
${userStory.acceptanceCriteria.map((c: string) => `  - ${c}`).join('\n')}

## Component Code
\`\`\`tsx
${request.componentCode}
\`\`\`

Every test must contain at least one real assertion. If a criterion cannot be
asserted, emit test.fixme() for it rather than an empty test body.

Return ONLY valid TypeScript/Playwright code.`;
  }

  /**
   * Deterministic generation from static analysis of the component.
   *
   * Every emitted test either contains a real assertion or is marked
   * test.fixme(). An empty test body is never produced, because an empty
   * Playwright test passes and would inflate the pass rate.
   */
  private generateTestsLocal(request: BobAgentRequest): BobAgentResponse {
    const { componentAnalysis, userStory } = request;

    const implemented: string[] = [];
    const deferred: string[] = [];
    const blocks: string[] = [];
    let needsCallNames = false;

    for (const criterion of userStory.acceptanceCriteria) {
      const result = synthesize(componentAnalysis, criterion);
      const title = criterion.replace(/'/g, "\\'");

      if (result) {
        implemented.push(criterion);
        if (result.body.includes('callNames')) needsCallNames = true;
        blocks.push(
          [
            `  test('${title}', async ({ page }) => {`,
            `    await page.goto('${this.route(componentAnalysis, result.variant)}');`,
            `    ${result.body}`,
            `  });`
          ].join('\n')
        );
      } else {
        deferred.push(criterion);
        blocks.push(
          [
            `  // No assertion could be derived from this criterion by static`,
            `  // analysis. Marked pending so it is not counted as passing.`,
            `  test.fixme('${title}', async ({ page }) => {`,
            `    await page.goto('${this.route(componentAnalysis, 'default')}');`,
            `  });`
          ].join('\n')
        );
      }
    }

    const header = [
      `import { test, expect } from '@playwright/test';`,
      needsCallNames ? `import { callNames } from './_helpers';` : null,
      ``,
      `// Generated by testgen-ai from ${componentAnalysis.name}.tsx +`,
      `// ${userStory.title}. Source: static analysis.`,
      `// ${implemented.length} of ${userStory.acceptanceCriteria.length} criteria asserted;`,
      `// ${deferred.length} marked test.fixme().`,
      ``
    ]
      .filter(l => l !== null)
      .join('\n');

    const testCode = [
      header,
      `test.describe('${componentAnalysis.name}', () => {`,
      blocks.join('\n\n'),
      `});`,
      ``
    ].join('\n');

    return {
      testCode,
      explanation: `Generated ${implemented.length} asserted tests and ${deferred.length} pending tests from static analysis.`,
      testCases: userStory.acceptanceCriteria,
      implemented,
      deferred,
      source: 'static-analysis',
      suggestedImprovements: [
        'Set BOB_API_KEY and a reachable BOB_API_BASE_URL to enable model-driven generation',
        `Add harness fixture variants for ${componentAnalysis.name} to cover more criteria`,
        'Review test.fixme() cases and implement them manually'
      ]
    };
  }

  private route(a: ComponentAnalysis, variant: string): string {
    return `/?component=${a.name}&variant=${variant}`;
  }

  async isAvailable(): Promise<boolean> {
    if (!this.apiKey) return false;
    try {
      await this.client.get('/health');
      return true;
    } catch {
      return false;
    }
  }
}
