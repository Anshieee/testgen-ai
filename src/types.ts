export interface ComponentAnalysis {
  name: string;
  path: string;
  imports: string[];
  props: PropDefinition[];
  state: StateDefinition[];
  handlers: HandlerDefinition[];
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
  suggestedImprovements: string[];
}
