import * as fs from 'fs';
import { ComponentAnalysis, PropDefinition, StateDefinition, HandlerDefinition } from './types';

export class ComponentParser {
  parseComponent(filePath: string): ComponentAnalysis {
    const content = fs.readFileSync(filePath, 'utf-8');
    const name = this.extractComponentName(content, filePath);
    
    return {
      name,
      path: filePath,
      imports: this.extractImports(content),
      props: this.extractProps(content),
      state: this.extractState(content),
      handlers: this.extractHandlers(content)
    };
  }

  private extractComponentName(content: string, filePath: string): string {
    // Try to extract from export statement
    const exportMatch = content.match(/export\s+(?:default\s+)?(?:function|const)\s+(\w+)/);
    if (exportMatch) return exportMatch[1];
    
    // Fallback to filename
    return filePath.split('/').pop()?.replace(/\.(tsx|ts|jsx|js)$/, '') || 'Component';
  }

  private extractImports(content: string): string[] {
    const importRegex = /import\s+(?:{[^}]+}|[^from]+)\s+from\s+['"]([^'"]+)['"]/g;
    const imports: string[] = [];
    let match;
    while ((match = importRegex.exec(content)) !== null) {
      imports.push(match[1]);
    }
    return imports;
  }

  private extractProps(content: string): PropDefinition[] {
    const props: PropDefinition[] = [];
    
    // Look for TypeScript interface Props
    const interfaceMatch = content.match(/interface\s+\w*Props\s*{([^}]+)}/);
    if (interfaceMatch) {
      const propLines = interfaceMatch[1].split(';');
      for (const line of propLines) {
        const propMatch = line.match(/(\w+)\s*\??\s*:\s*(.+)/);
        if (propMatch) {
          props.push({
            name: propMatch[1].trim(),
            type: propMatch[2].trim(),
            optional: line.includes('?')
          });
        }
      }
    }
    
    return props;
  }

  private extractState(content: string): StateDefinition[] {
    const state: StateDefinition[] = [];
    
    // Look for useState hooks
    const useStateRegex = /useState\s*<\s*(\w+)\s*>\s*\(\s*([^)]*)\s*\)/g;
    let match;
    while ((match = useStateRegex.exec(content)) !== null) {
      state.push({
        type: match[1],
        initialValue: match[2],
        name: `state_${state.length}`
      });
    }
    
    return state;
  }

  private extractHandlers(content: string): HandlerDefinition[] {
    const handlers: HandlerDefinition[] = [];
    
    // Look for const handleXxx = (args) => {}
    const handlerRegex = /const\s+(handle\w+)\s*=\s*\(([^)]*)\)/g;
    let match;
    while ((match = handlerRegex.exec(content)) !== null) {
      handlers.push({
        name: match[1],
        params: match[2].split(',').map(p => p.trim())
      });
    }
    
    return handlers;
  }
}
