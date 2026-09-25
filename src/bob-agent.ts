import axios, { AxiosInstance } from 'axios';
import { BobAgentRequest, BobAgentResponse, UserStory } from './types';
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
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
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

      return {
        testCode: response.data.testCode || '',
        explanation: response.data.explanation || '',
        testCases: response.data.testCases || [],
        suggestedImprovements: response.data.suggestedImprovements || []
      };
    } catch (error) {
      console.error('Bob API error:', error);
      return this.generateTestsLocal(request);
    }
  }

  private buildPrompt(request: BobAgentRequest): string {
    const { componentAnalysis, userStory } = request;
    
    return `You are an expert test generation specialist. Generate comprehensive Playwright E2E tests for the following React component.

## Component Analysis
- Name: ${componentAnalysis.name}
- Props: ${JSON.stringify(componentAnalysis.props)}
- State: ${JSON.stringify(componentAnalysis.state)}
- Handlers: ${JSON.stringify(componentAnalysis.handlers)}

## User Story
- Title: ${userStory.title}
- Description: ${userStory.description}
- Acceptance Criteria:
${userStory.acceptanceCriteria.map((c: string) => `  - ${c}`).join('\n')}

## Component Code
\`\`\`tsx
${request.componentCode}
\`\`\`

Generate a comprehensive Playwright test suite that:
1. Tests all acceptance criteria
2. Covers main user flows
3. Validates props and state changes
4. Tests error handling
5. Uses best practices (Page Object Model, data-testid locators, proper waits)

Return ONLY valid TypeScript/Playwright code.`;
  }

  private generateTestsLocal(request: BobAgentRequest): BobAgentResponse {
    const { componentAnalysis, userStory } = request;
    const componentName = componentAnalysis.name;
    
    const testCode = this.generateBasicTestSuite(componentName, userStory);
    
    return {
      testCode,
      explanation: 'Generated basic test suite (Bob API not available)',
      testCases: userStory.acceptanceCriteria,
      suggestedImprovements: [
        'Configure BOB_API_KEY to enable advanced test generation',
        'Add component-specific mock data fixtures',
        'Implement Page Object Model pattern for complex interactions'
      ]
    };
  }

  private generateBasicTestSuite(componentName: string, userStory: UserStory): string {
    return `import { test, expect } from '@playwright/test';

test.describe('${componentName}', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to component or set up test environment
    await page.goto('/');
  });

  test('should render ${componentName}', async ({ page }) => {
    // Verify component is rendered
    const component = page.locator('[data-testid="${componentName.toLowerCase()}"]');
    await expect(component).toBeVisible();
  });

  // Generated from user story: ${userStory.title}
  // ${userStory.description}
${userStory.acceptanceCriteria.map((criterion: string) => `
  test('should ${criterion.toLowerCase()}', async ({ page }) => {
    // Test implementation for: ${criterion}
    // TODO: Implement test based on component behavior
  });`).join('\n')}

  test('should handle user interactions', async ({ page }) => {
    // Test user interactions (clicks, typing, etc.)
    // TODO: Add interaction tests specific to this component
  });

  test('should validate props', async ({ page }) => {
    // Test component behavior with different props
    // TODO: Add prop validation tests
  });
});
`;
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
