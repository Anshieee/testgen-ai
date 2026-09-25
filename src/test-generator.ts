import * as fs from 'fs';
import * as path from 'path';
import { GeneratedTest, UserStory } from './types';
import { BobAgent } from './bob-agent';
import { ComponentParser } from './component-parser';

export class TestGenerator {
  private bobAgent: BobAgent;
  private componentParser: ComponentParser;
  private outputDir: string;

  constructor(outputDir: string = 'tests/e2e') {
    this.bobAgent = new BobAgent();
    this.componentParser = new ComponentParser();
    this.outputDir = outputDir;
    
    if (!fs.existsSync(this.outputDir)) {
      fs.mkdirSync(this.outputDir, { recursive: true });
    }
  }

  async generateTestsForComponent(
    componentPath: string,
    userStoryPath: string
  ): Promise<GeneratedTest> {
    // Read component file
    const componentCode = fs.readFileSync(componentPath, 'utf-8');
    
    // Parse component
    const componentAnalysis = this.componentParser.parseComponent(componentPath);
    
    // Read user story
    const userStory = this.parseUserStory(userStoryPath);
    
    // Generate tests using Bob
    const bobResponse = await this.bobAgent.generateTests({
      componentCode,
      componentAnalysis,
      userStory
    });

    // Format output
    const fileName = `${componentAnalysis.name}.spec.ts`;
    const outputPath = path.join(this.outputDir, fileName);
    
    // Write to file
    fs.writeFileSync(outputPath, bobResponse.testCode, 'utf-8');
    
    return {
      fileName,
      content: bobResponse.testCode,
      testCount: bobResponse.testCases.length,
      coverage: bobResponse.testCases
    };
  }

  private parseUserStory(filePath: string): UserStory {
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(content);
      return parsed;
    } catch {
      // Try parsing markdown format
      return this.parseUserStoryMarkdown(filePath);
    }
  }

  private parseUserStoryMarkdown(filePath: string): UserStory {
    const content = fs.readFileSync(filePath, 'utf-8');
    
    const titleMatch = content.match(/^#\s+(.+)$/m);
    const descriptionMatch = content.match(/^##\s+Description\n([\s\S]+?)(?=^##|$)/m);
    const criteriaMatch = content.match(/^##\s+Acceptance Criteria\n([\s\S]+?)(?=^##|$)/m);
    
    const title = titleMatch ? titleMatch[1].trim() : 'User Story';
    const description = descriptionMatch ? descriptionMatch[1].trim() : '';
    
    let acceptanceCriteria: string[] = [];
    if (criteriaMatch) {
      acceptanceCriteria = criteriaMatch[1]
        .split('\n')
        .filter(line => line.trim().startsWith('-'))
        .map(line => line.replace(/^-\s*/, '').trim());
    }
    
    return { title, description, acceptanceCriteria };
  }

  async generateBatchTests(
    componentDir: string,
    storiesDir: string
  ): Promise<GeneratedTest[]> {
    const results: GeneratedTest[] = [];
    
    const files = fs.readdirSync(componentDir);
    for (const file of files) {
      if (!file.endsWith('.tsx') && !file.endsWith('.ts')) continue;
      
      const componentPath = path.join(componentDir, file);
      const componentName = path.basename(file, path.extname(file));
      const storyPath = path.join(storiesDir, `${componentName}.story.md`);
      
      if (!fs.existsSync(storyPath)) {
        console.log(`⚠️  No user story found for ${componentName}, skipping`);
        continue;
      }
      
      try {
        const result = await this.generateTestsForComponent(componentPath, storyPath);
        results.push(result);
        console.log(`✅ Generated tests for ${componentName}`);
      } catch (error) {
        console.error(`❌ Failed to generate tests for ${componentName}:`, error);
      }
    }
    
    return results;
  }

  getGeneratedTestsInfo(): { path: string; count: number; tests: string[] } {
    const files = fs.readdirSync(this.outputDir);
    const tests = files.filter(f => f.endsWith('.spec.ts'));
    
    return {
      path: path.resolve(this.outputDir),
      count: tests.length,
      tests
    };
  }
}
