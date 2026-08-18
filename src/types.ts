export interface RequirementSource {
  id: string;
  name: string;
  size: number;
  type: string; // 'text' | 'excel' | 'docx' | 'pptx' | 'manual' | 'jira'
  rawText: string;
  parsedAt: string;
}

export interface TestStep {
  id: string;
  text: string;
  mappedPage?: string; // e.g. 'LoginPage'
  mappedAction?: string; // e.g. 'login(username, password)'
  status: 'pending' | 'mapped' | 'unmapped';
}

export interface ParsedScenario {
  id: string;
  title: string;
  description?: string;
  steps: TestStep[];
}

export interface GeneratedFile {
  path: string;
  content: string;
}

export interface GenerationSettings {
  baseUrl: string;
  defaultTimeout: number; // in ms, e.g. 10000
  framework: 'standard' | 'playq' | 'cucumber'; // standard = POM, playq = PlayQ/PLAQ, cucumber = Cucumber JS Playwright
  generateScreenshots: boolean;
  generateTrace: boolean;
  targetBrowsers: ('chromium' | 'firefox' | 'webkit')[];
}

export interface JiraConfig {
  host: string;
  email: string;
  apiToken: string;
  storyId: string;
}

export interface GitConfig {
  repoUrl: string;
  branch: string;
  token: string;
}

export interface AiProviderConfig {
  provider: 'gemini' | 'openai' | 'anthropic' | 'bedrock' | 'azure_foundry' | 'gcp_vertex' | 'custom';
  apiKey?: string;
  customEndpoint?: string;
  modelName?: string;
  // Amazon Bedrock connection fields
  awsRegion?: string;
  awsAccessKeyId?: string;
  awsSecretAccessKey?: string;
  // Azure AI Foundry / Azure OpenAI connection fields
  azureEndpoint?: string;
  azureApiKey?: string;
  azureDeploymentName?: string;
  azureApiVersion?: string;
  // GCP Vertex AI connection fields
  gcpProjectId?: string;
  gcpLocation?: string;
  gcpAuthToken?: string;
}

export interface QAWarningError {
  id: string;
  severity: 'info' | 'warning' | 'error';
  category: 'ambiguity' | 'unparseable' | 'conflict' | 'structure' | 'general';
  message: string;
  context?: string;
}

export interface QAConversionSummaryReport {
  successfulConversionsCount: number;
  errorsCount: number;
  warningsCount: number;
  manualReviewItems: string[];
}

export interface Workspace {
  files: GeneratedFile[];
  scenarios: ParsedScenario[];
  summary: string;
  pageObjectsMap: {
    pageName: string;
    description: string;
    locators: { name: string; selector: string; type: string }[];
    actions: { name: string; description: string; code: string }[];
  }[];
  errorsAndWarnings?: QAWarningError[];
  summaryReport?: QAConversionSummaryReport;
}

