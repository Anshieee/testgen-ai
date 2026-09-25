export interface ComponentAnalysis {
  name: string;
  path: string;
  imports: string[];
  props: PropDefinition[];
  state: StateDefinition[];
  handlers: HandlerDefinition[];
  /** data-testid values found in the component's JSX. */
  testIds: TestIdDefinition[];
  /** Props that are callbacks (onClick, onSelect, ...). */
  callbacks: PropDefinition[];
  /** aria-* attribute names used in the JSX. */
  ariaAttributes: string[];
  /** Form controls with their declared input type. */
  inputs: InputDefinition[];
}

export interface InputDefinition {
  testId: string;
  /** The tag's type attribute: email, password, file, submit, text, ... */
  type: string;
  tag: 'input' | 'button' | 'textarea' | 'select';
}

export interface TestIdDefinition {
  /** Raw source value, e.g. "accordion" or "accordion-item-${item.id}". */
  raw: string;
  /** True when the value is a template literal with interpolation. */
  dynamic: boolean;
  /** For dynamic ids, the literal prefix before the first interpolation. */
  prefix: string;
}

export interface PropDefinition {
  name: string;
  type: string;
  optional: boolean;
  description?: string;
}

export interface StateDefinition {
  name: string;
  type: string;
  initialValue?: string;
}

export interface HandlerDefinition {
  name: string;
  params: string[];
  description?: string;
}

export interface UserStory {
  title: string;
  description: string;
  acceptanceCriteria: string[];
}

export interface GeneratedTest {
  fileName: string;
  content: string;
  testCount: number;
  coverage: string[];
  /** Criteria that produced a real assertion. */
  implemented: string[];
  /** Criteria emitted as test.fixme() because no assertion could be derived. */
  deferred: string[];
  /** Wall-clock milliseconds for this component's generation. */
  durationMs: number;
  /** Which path produced the tests. */
  source: 'bob-api' | 'static-analysis';
}

export interface BobAgentRequest {
  componentCode: string;
  componentAnalysis: ComponentAnalysis;
  userStory: UserStory;
  existingTests?: string;
}

export interface BobAgentResponse {
  testCode: string;
  explanation: string;
  testCases: string[];
  implemented: string[];
  deferred: string[];
  source: 'bob-api' | 'static-analysis';
  suggestedImprovements: string[];
}
