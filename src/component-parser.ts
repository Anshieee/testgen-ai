import * as fs from 'fs';
import {
  ComponentAnalysis,
  PropDefinition,
  StateDefinition,
  HandlerDefinition,
  TestIdDefinition,
  InputDefinition
} from './types';
import { analyseJsx } from './jsx-analysis';

export class ComponentParser {
  parseComponent(filePath: string): ComponentAnalysis {
    const content = fs.readFileSync(filePath, 'utf-8');
    const name = this.extractComponentName(content, filePath);
    const props = this.extractProps(content, name);

    const callbacks = props.filter(p => this.isCallback(p));
    return {
      name,
      path: filePath,
      source: content,
      jsx: analyseJsx(content, callbacks.map(c => c.name)),
      imports: this.extractImports(content),
      props,
      state: this.extractState(content),
      handlers: this.extractHandlers(content),
      testIds: this.extractTestIds(content),
      callbacks,
      ariaAttributes: this.extractAriaAttributes(content),
      inputs: this.extractInputs(content)
    };
  }

  private isCallback(prop: PropDefinition): boolean {
    return /^on[A-Z]/.test(prop.name) || prop.type.includes('=>');
  }

  private extractComponentName(content: string, filePath: string): string {
    const exportMatch = content.match(
      /export\s+(?:default\s+)?(?:function|const)\s+(\w+)/
    );
    if (exportMatch) return exportMatch[1];
    return (
      filePath.split('/').pop()?.replace(/\.(tsx|ts|jsx|js)$/, '') || 'Component'
    );
  }

  private extractImports(content: string): string[] {
    const importRegex = /import\s+(?:{[^}]+}|[^;]*?)\s+from\s+['"]([^'"]+)['"]/g;
    const imports: string[] = [];
    let match;
    while ((match = importRegex.exec(content)) !== null) {
      imports.push(match[1]);
    }
    return imports;
  }

  /**
   * Extract every data-testid in the JSX.
   *
   * Two forms are recognised:
   *   data-testid="accordion"                        -> static
   *   data-testid={`accordion-item-${item.id}`}      -> dynamic, prefix "accordion-item-"
   *
   * The prefix matters because generated tests select dynamic ids with a
   * ^= attribute-prefix selector rather than an exact match.
   */
  private extractTestIds(content: string): TestIdDefinition[] {
    const found = new Map<string, TestIdDefinition>();

    const staticRegex = /data-testid\s*=\s*"([^"]+)"/g;
    let match;
    while ((match = staticRegex.exec(content)) !== null) {
      found.set(match[1], { raw: match[1], dynamic: false, prefix: match[1] });
    }

    const templateRegex = /data-testid\s*=\s*\{\s*`([^`]+)`\s*\}/g;
    while ((match = templateRegex.exec(content)) !== null) {
      const raw = match[1];
      const interpolationAt = raw.indexOf('${');
      if (interpolationAt === -1) {
        found.set(raw, { raw, dynamic: false, prefix: raw });
      } else {
        found.set(raw, {
          raw,
          dynamic: true,
          prefix: raw.slice(0, interpolationAt)
        });
      }
    }

    // data-testid={someVariable} - present but opaque to static analysis.
    const exprRegex = /data-testid\s*=\s*\{\s*([A-Za-z_$][\w$.]*)\s*\}/g;
    while ((match = exprRegex.exec(content)) !== null) {
      const raw = match[1];
      if (!found.has(raw)) {
        found.set(raw, { raw, dynamic: true, prefix: '' });
      }
    }

    return Array.from(found.values());
  }

  /**
   * Pair each form control's data-testid with its declared type attribute.
   * Generated tests need this to know that a control is type="file" (requiring
   * setInputFiles) rather than something clickable, and to choose a plausible
   * value when filling type="email" vs type="password".
   */
  private extractInputs(content: string): InputDefinition[] {
    const inputs: InputDefinition[] = [];
    const tagRegex = /<(input|button|textarea|select)\b([^>]*)>/g;
    let match;
    while ((match = tagRegex.exec(content)) !== null) {
      const tag = match[1] as InputDefinition['tag'];
      const attrs = match[2];
      const idMatch = attrs.match(/data-testid\s*=\s*"([^"]+)"/);
      if (!idMatch) continue;
      const typeMatch = attrs.match(/\btype\s*=\s*"([^"]+)"/);
      inputs.push({
        testId: idMatch[1],
        type: typeMatch ? typeMatch[1] : tag === 'button' ? 'button' : 'text',
        tag
      });
    }
    return inputs;
  }

  private extractAriaAttributes(content: string): string[] {
    const set = new Set<string>();
    const regex = /\b(aria-[a-z]+)\s*=/g;
    let match;
    while ((match = regex.exec(content)) !== null) {
      set.add(match[1]);
    }
    if (/\brole\s*=/.test(content)) set.add('role');
    return Array.from(set);
  }

  /**
   * Extract the props interface using brace counting so that nested object
   * and function types do not truncate the block (the previous [^}]+ match
   * stopped at the first closing brace).
   */
  private extractProps(content: string, componentName: string): PropDefinition[] {
    const body =
      this.extractInterfaceBody(content, `${componentName}Props`) ??
      this.extractInterfaceBody(content, null);

    if (!body) return [];

    const props: PropDefinition[] = [];
    for (const line of this.splitTopLevelMembers(body)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('*')) continue;

      const propMatch = trimmed.match(/^(\w+)\s*(\?)?\s*:\s*([\s\S]+)$/);
      if (propMatch) {
        props.push({
          name: propMatch[1],
          type: propMatch[3].trim().replace(/;$/, ''),
          optional: propMatch[2] === '?'
        });
      }
    }
    return props;
  }

  /** Find `interface <name> {...}` (or any *Props interface) and return its body. */
  private extractInterfaceBody(content: string, name: string | null): string | null {
    const pattern = name
      ? new RegExp(`interface\\s+${name}\\s*\\{`)
      : /interface\s+\w*Props\s*\{/;
    const start = content.match(pattern);
    if (!start || start.index === undefined) return null;

    const openIndex = content.indexOf('{', start.index);
    let depth = 0;
    for (let i = openIndex; i < content.length; i++) {
      if (content[i] === '{') depth++;
      else if (content[i] === '}') {
        depth--;
        if (depth === 0) return content.slice(openIndex + 1, i);
      }
    }
    return null;
  }

  /** Split interface members on top-level semicolons/newlines only. */
  private splitTopLevelMembers(body: string): string[] {
    const members: string[] = [];
    let depth = 0;
    let current = '';
    for (const char of body) {
      if (char === '{' || char === '(' || char === '<') depth++;
      if (char === '}' || char === ')' || char === '>') depth--;

      if ((char === ';' || char === '\n') && depth <= 0) {
        if (current.trim()) members.push(current);
        current = '';
      } else {
        current += char;
      }
    }
    if (current.trim()) members.push(current);
    return members;
  }

  /**
   * Extract useState hooks, recovering the real variable name from the
   * destructuring pattern instead of labelling them state_0, state_1.
   */
  private extractState(content: string): StateDefinition[] {
    const state: StateDefinition[] = [];
    const regex =
      /const\s*\[\s*(\w+)\s*,\s*(\w+)\s*\]\s*=\s*useState\s*(?:<([^>]+)>)?\s*\(([\s\S]*?)\)\s*;/g;
    let match;
    while ((match = regex.exec(content)) !== null) {
      state.push({
        name: match[1],
        type: (match[3] || 'inferred').trim(),
        initialValue: match[4].trim()
      });
    }
    return state;
  }

  private extractHandlers(content: string): HandlerDefinition[] {
    const handlers: HandlerDefinition[] = [];
    const regex = /const\s+(handle\w+)\s*=\s*\(([^)]*)\)/g;
    let match;
    while ((match = regex.exec(content)) !== null) {
      handlers.push({
        name: match[1],
        params: match[2]
          .split(',')
          .map(p => p.trim())
          .filter(Boolean)
      });
    }
    return handlers;
  }
}
