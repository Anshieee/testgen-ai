import * as fs from 'fs';
import * as path from 'path';
import { GeneratedTest, UserStory } from './types';
import { SpecWriter } from './spec-writer';
import { ComponentParser } from './component-parser';
import { ensureFixture } from './fixture-generator';

export class TestGenerator {
  private writer: SpecWriter;
  private componentParser: ComponentParser;
  private outputDir: string;
  /** Generate harness fixtures from prop types for components that have none. */
  autoFixtures = true;
  lastFixture: { added: boolean; variants: string[] } | null = null;

  constructor(outputDir: string = 'tests/e2e') {
    this.writer = new SpecWriter();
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
    const startedAt = Date.now();

    const componentCode = fs.readFileSync(componentPath, 'utf-8');
    const componentAnalysis = this.componentParser.parseComponent(componentPath);
    const userStory = this.parseUserStory(userStoryPath);
    // Zero-config: derive harness fixtures from prop types when none exist.
    if (this.autoFixtures) this.lastFixture = ensureFixture(componentAnalysis);

    const spec = this.writer.generate({
      componentCode,
      componentAnalysis,
      userStory
    });

    const fileName = `${componentAnalysis.name}.spec.ts`;
    const outputPath = path.join(this.outputDir, fileName);
    fs.writeFileSync(outputPath, spec.testCode, 'utf-8');

    const testCount = this.countTests(spec.testCode);

    return {
      fileName,
      content: spec.testCode,
      testCount,
      coverage: spec.testCases,
      implemented: spec.implemented,
      deferred: spec.deferred,
      durationMs: Date.now() - startedAt,
      source: spec.source
    };
  }

  /** Count test() and test.fixme() declarations in generated code. */
  private countTests(code: string): number {
    const matches = code.match(/^\s*test(?:\.fixme)?\s*\(/gm);
    return matches ? matches.length : 0;
  }

  private parseUserStory(filePath: string): UserStory {
    const content = fs.readFileSync(filePath, 'utf-8');
    try {
      return JSON.parse(content);
    } catch {
      return this.parseUserStoryMarkdown(content);
    }
  }

  /**
   * Parse a markdown user story.
   *
   * Sections are located by scanning lines rather than with a regex. The
   * previous implementation used /(?=^##|$)/m, where $ matches at every line
   * end under the m flag, so the lazy quantifier terminated after the first
   * line and all but one acceptance criterion was silently discarded.
   */
  private parseUserStoryMarkdown(content: string): UserStory {
    const lines = content.split(/\r?\n/);

    let title = 'User Story';
    const titleLine = lines.find(l => /^#\s+/.test(l));
    if (titleLine) title = titleLine.replace(/^#\s+/, '').trim();

    const sections = new Map<string, string[]>();
    let current: string | null = null;
    for (const line of lines) {
      const heading = line.match(/^##\s+(.+)$/);
      if (heading) {
        current = heading[1].trim().toLowerCase();
        sections.set(current, []);
        continue;
      }
      if (current) sections.get(current)!.push(line);
    }

    const criteriaLines = sections.get('acceptance criteria') ?? [];
    const acceptanceCriteria = criteriaLines
      .filter(l => /^\s*[-*]\s+/.test(l))
      .map(l => l.replace(/^\s*[-*]\s+/, '').trim())
      .filter(Boolean);

    // Description: an explicit section, else the prose between title and the
    // first ## heading.
    let description = (sections.get('description') ?? []).join(' ').trim();
    if (!description) {
      const firstHeadingIdx = lines.findIndex(l => /^##\s+/.test(l));
      const titleIdx = lines.findIndex(l => /^#\s+/.test(l));
      if (firstHeadingIdx > -1 && titleIdx > -1) {
        description = lines
          .slice(titleIdx + 1, firstHeadingIdx)
          .join(' ')
          .trim();
      }
    }

    return { title, description, acceptanceCriteria };
  }

  async generateBatchTests(
    componentDir: string,
    storiesDir: string
  ): Promise<GeneratedTest[]> {
    const results: GeneratedTest[] = [];

    const files = fs.readdirSync(componentDir).sort();
    for (const file of files) {
      if (!file.endsWith('.tsx') && !file.endsWith('.ts')) continue;

      const componentPath = path.join(componentDir, file);
      const componentName = path.basename(file, path.extname(file));
      const storyPath = path.join(storiesDir, `${componentName}.story.md`);

      if (!fs.existsSync(storyPath)) {
        console.log(`  skip ${componentName}: no .story.md found`);
        continue;
      }

      try {
        const result = await this.generateTestsForComponent(componentPath, storyPath);
        results.push(result);
        console.log(
          `  ${componentName}: ${result.implemented.length} asserted, ` +
            `${result.deferred.length} pending, ${result.durationMs}ms`
        );
      } catch (error) {
        console.error(`  FAILED ${componentName}:`, error);
      }
    }

    return results;
  }

  getGeneratedTestsInfo(): { path: string; count: number; tests: string[] } {
    const files = fs.readdirSync(this.outputDir);
    const tests = files.filter(f => f.endsWith('.spec.ts'));
    return { path: path.resolve(this.outputDir), count: tests.length, tests };
  }
}
