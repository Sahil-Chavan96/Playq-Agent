import { useState } from "react";
import { Cpu, ChevronRight, Play, RefreshCw, FileText, Settings, Layers, Download, CheckCircle2, AlertCircle, PlayCircle, HelpCircle, Database, Server, Key, ShieldAlert } from "lucide-react";
import UploadArea from "./components/UploadArea";
import SystemInstructionsPanel from "./components/SystemInstructionsPanel";
import WorkspaceViewer from "./components/WorkspaceViewer";
import { RequirementSource, ParsedScenario, GenerationSettings, Workspace, AiProviderConfig } from "./types";

export default function App() {
  const [sources, setSources] = useState<RequirementSource[]>([]);
  const [manualText, setManualText] = useState<string>("");
  const [settings, setSettings] = useState<GenerationSettings>({
    baseUrl: "https://saucedemo.com",
    defaultTimeout: 10000,
    framework: "playq",
    generateScreenshots: true,
    generateTrace: true,
    targetBrowsers: ["chromium"],
  });
  const [customDirectives, setCustomDirectives] = useState<string>("");

  // Jira credentials and states
  const [jiraConfig, setJiraConfig] = useState({
    host: "",
    email: "",
    apiToken: "",
    storyId: "",
  });
  const [jiraLoading, setJiraLoading] = useState(false);
  const [jiraError, setJiraError] = useState<string | null>(null);
  const [jiraSuccess, setJiraSuccess] = useState<string | null>(null);

  // AI Provider config and states
  const [aiConfig, setAiConfig] = useState<AiProviderConfig>({
    provider: "gemini",
    apiKey: "",
    customEndpoint: "",
    modelName: "",
  });

  // UI Flow Steps: 'input' | 'generating' | 'workspace'
  const [flowState, setFlowState] = useState<"input" | "generating" | "workspace">("input");
  const [loadingStep, setLoadingStep] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);

  const handleImportJira = async () => {
    if (!jiraConfig.host || !jiraConfig.storyId) {
      setJiraError("Jira Host name and Story/Issue ID (e.g. QA-101) are required.");
      return;
    }
    setJiraLoading(true);
    setJiraError(null);
    setJiraSuccess(null);
    try {
      const response = await fetch("/api/jira/story", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(jiraConfig),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to retrieve Jira Story details.");
      }

      // Add to sources array
      const newSource: RequirementSource = {
        id: `jira-${Date.now()}`,
        name: `Jira story: ${jiraConfig.storyId} - ${data.summary || "Imported"}`,
        size: data.rawText.length,
        type: "jira",
        rawText: data.rawText,
        parsedAt: new Date().toLocaleTimeString(),
      };

      setSources((prev) => [...prev, newSource]);
      setJiraSuccess(`Story "${data.summary}" has been retrieved and loaded successfully!`);
    } catch (err: any) {
      setJiraError(err.message || "Connection refused. Please check credentials.");
    } finally {
      setJiraLoading(false);
    }
  };

  const handleStartGeneration = async () => {
    // Compile all requirements text
    let fullRequirementsText = "";
    sources.forEach((src) => {
      fullRequirementsText += `\n--- SOURCE FILE: ${src.name} ---\n${src.rawText}\n`;
    });

    if (manualText.trim()) {
      fullRequirementsText += `\n--- MANUAL INPUT ---\n${manualText}\n`;
    }

    if (!fullRequirementsText.trim()) {
      setErrorMsg("Please upload a file, fetch a Jira story, or paste requirements in the editor to proceed.");
      return;
    }

    setErrorMsg(null);
    setFlowState("generating");

    // Dynamic loading micro-animations simulation representing AI phases
    const steps = [
      "Analyzing document contexts & mapping user scenarios...",
      "Identifying logical boundaries and defining required Page Objects...",
      "Generating DOM locators, element selectors & click actions...",
      "Injecting standard POM playwright.config.ts structures...",
      "Compiling custom PlayQ page fixtures and specifications...",
      "Performing deep cognitive audit on requirements & compiling logs...",
      "Validating runnable TypeScript syntax structure...",
    ];

    let stepIdx = 0;
    setLoadingStep(steps[0]);

    const interval = setInterval(() => {
      stepIdx++;
      if (stepIdx < steps.length) {
        setLoadingStep(steps[stepIdx]);
      }
    }, 2400);

    try {
      // Append any custom directive settings to requirements text
      let textWithDirectives = fullRequirementsText;
      if (customDirectives.trim()) {
        textWithDirectives += `\n\n--- CUSTOM USER DIRECTIVES ---\n${customDirectives}\n`;
      }

      const response = await fetch("/api/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          requirements: textWithDirectives,
          settings,
          aiConfig,
        }),
      });

      if (!response.ok) {
        const errJson = await response.json();
        throw new Error(errJson.error || "Failed to parse requirements through AI.");
      }

      const workspaceData: Workspace = await response.json();
      setWorkspace(workspaceData);
      setFlowState("workspace");
    } catch (err: any) {
      setErrorMsg(err.message || "An unexpected error occurred during generation.");
      setFlowState("input");
    } finally {
      clearInterval(interval);
    }
  };

  const handleReset = () => {
    setWorkspace(null);
    setFlowState("input");
  };

  return (
    <div className="min-h-screen bg-bg-dark text-slate-300 selection:bg-indigo-600/30 selection:text-indigo-400 font-sans">
      {/* Decorative ambient background accents */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-indigo-600/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/3 right-1/4 w-[400px] h-[400px] bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 py-8 relative z-10 space-y-8">
        
        {/* Header */}
        <header className="flex flex-col md:flex-row items-start md:items-center justify-between pb-6 border-b border-slate-800 gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-600 flex items-center justify-center text-white font-bold shadow-md shadow-indigo-500/10">
              <Cpu className="w-5.5 h-5.5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
                PlayQ <span className="text-indigo-400">Agent</span>
              </h1>
              <p className="text-xs text-slate-400 font-medium">
                Transform manual specifications directly into a modular Playwright page object repository
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] bg-panel-dark border border-slate-800 px-2.5 py-1 rounded-full text-slate-400 font-semibold font-mono">
              v1.1.0 (Advanced QA Audit & Git Enabled)
            </span>
          </div>
        </header>

        {/* STEP-BY-STEP FLOW */}

        {/* STATE 1: REQUIREMENTS INPUT SCREEN */}
        {flowState === "input" && (
          <main className="space-y-8 animate-fade-in">
            {/* Intro Hero card */}
            <section className="bg-panel-dark border border-slate-800 rounded-2xl p-6 md:p-8 flex flex-col md:flex-row gap-6 items-center justify-between">
              <div className="space-y-3 max-w-2xl text-center md:text-left">
                <h2 className="text-xl md:text-2xl font-extrabold text-white tracking-tight leading-tight">
                  Accelerate Quality Assurance to Light Speed
                </h2>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Upload user requirements, product specifications, manual test cases, Gherkin files, or spreadsheets. Our automation agent will ingest the documents, extract critical DOM states, synthesize custom selectors, and build a self-contained Playwright POM repository ready to download.
                </p>
              </div>

              {/* Quick statistics layout */}
              <div className="grid grid-cols-2 gap-4 shrink-0 bg-bar-dark border border-slate-800 rounded-xl p-4 min-w-[220px]">
                <div className="text-center p-1.5">
                  <span className="text-lg font-extrabold text-indigo-400 block font-mono">100%</span>
                  <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block mt-1">Modular POM</span>
                </div>
                <div className="text-center p-1.5 border-l border-slate-800">
                  <span className="text-lg font-extrabold text-indigo-400 block font-mono">ZIP</span>
                  <span className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider block mt-1">Ready Repo</span>
                </div>
              </div>
            </section>

            {/* Error Container */}
            {errorMsg && (
              <div className="flex items-start gap-3 bg-rose-500/10 border border-rose-500/20 rounded-xl p-4 text-rose-300 text-sm">
                <AlertCircle className="w-5 h-5 shrink-0 text-rose-400" />
                <div className="space-y-1">
                  <span className="font-bold block">Parsing Failure</span>
                  <p className="text-xs text-rose-300/90 leading-relaxed">{errorMsg}</p>
                </div>
              </div>
            )}

            {/* Upload Area */}
            <section className="space-y-4">
              <UploadArea
                sources={sources}
                onSourcesChange={setSources}
                manualText={manualText}
                onManualTextChange={setManualText}
              />
            </section>

            {/* NEW DOUBLE SECTION: Jira Import & AI Provider Configuration */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Jira Cloud Connection */}
              <div className="bg-panel-dark border border-slate-800 rounded-xl p-5 space-y-4 flex flex-col justify-between">
                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                    <Database className="w-4 h-4 text-indigo-400" />
                    <span>Jira Stories Integration</span>
                  </h3>
                  <p className="text-[11px] text-slate-400 leading-normal">
                    Import software product tickets or user stories directly from Jira Cloud. The QA Agent parses the story description, acceptance criteria, and sub-tasks into automated test suites.
                  </p>
                </div>

                {jiraSuccess && (
                  <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-[11px] flex items-start gap-2 animate-fade-in">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{jiraSuccess}</span>
                  </div>
                )}

                {jiraError && (
                  <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-[11px] flex items-start gap-2 animate-fade-in">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>{jiraError}</span>
                  </div>
                )}

                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Jira Cloud Host</label>
                      <input
                        type="text"
                        value={jiraConfig.host}
                        onChange={(e) => setJiraConfig({ ...jiraConfig, host: e.target.value })}
                        placeholder="your-org.atlassian.net"
                        className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3.5 py-2 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/40"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Story/Issue ID</label>
                      <input
                        type="text"
                        value={jiraConfig.storyId}
                        onChange={(e) => setJiraConfig({ ...jiraConfig, storyId: e.target.value })}
                        placeholder="QA-404"
                        className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3.5 py-2 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/40"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase flex justify-between">
                        <span>Email Address</span>
                        <span className="text-[9px] text-slate-600 font-normal">Optional</span>
                      </label>
                      <input
                        type="email"
                        value={jiraConfig.email}
                        onChange={(e) => setJiraConfig({ ...jiraConfig, email: e.target.value })}
                        placeholder="your-name@org.com"
                        className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3.5 py-2 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/40"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase flex justify-between">
                        <span>API Token</span>
                        <span className="text-[9px] text-slate-600 font-normal">Optional</span>
                      </label>
                      <input
                        type="password"
                        value={jiraConfig.apiToken}
                        onChange={(e) => setJiraConfig({ ...jiraConfig, apiToken: e.target.value })}
                        placeholder="ATATT3xFfGF0..."
                        className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3.5 py-2 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/40"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={jiraLoading}
                    onClick={handleImportJira}
                    className="w-full py-2 bg-slate-800 hover:bg-slate-700 disabled:bg-slate-900 border border-slate-700/85 text-white font-bold rounded-lg text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    {jiraLoading ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                        <span>Fetching Ticket Content...</span>
                      </>
                    ) : (
                      <>
                        <Database className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Connect & Import Story</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* AI Provider Config */}
              <div className="bg-panel-dark border border-slate-800 rounded-xl p-5 space-y-4 flex flex-col justify-between">
                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                    <Server className="w-4 h-4 text-indigo-400" />
                    <span>AI Model Provider & Enterprise Cloud Engines</span>
                  </h3>
                  <p className="text-[11px] text-slate-400 leading-normal">
                    Connect Amazon Bedrock, Azure AI Foundry, GCP Vertex AI, OpenAI, Anthropic, or custom endpoints. Leave blank to automatically use our high-speed server-side Gemini API pipeline.
                  </p>
                </div>

                <div className="space-y-3">
                  {/* Provider Dropdown */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Select AI Engine Provider</label>
                    <select
                      value={aiConfig.provider}
                      onChange={(e) => setAiConfig({ ...aiConfig, provider: e.target.value as any })}
                      className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 outline-none focus:border-indigo-500/40 cursor-pointer font-bold"
                    >
                      <option value="gemini">Gemini AI (Default Integrated Pipeline)</option>
                      <option value="bedrock">Amazon Bedrock (AWS Cloud)</option>
                      <option value="azure_foundry">Azure AI Foundry / Azure OpenAI</option>
                      <option value="gcp_vertex">GCP Vertex AI (Google Cloud Platform)</option>
                      <option value="openai">OpenAI (GPT-4o, o1, o3-mini)</option>
                      <option value="anthropic">Anthropic (Claude-3.5-Sonnet)</option>
                      <option value="custom">Custom API Proxy Endpoint</option>
                    </select>
                  </div>

                  {/* Amazon Bedrock Specific Fields */}
                  {aiConfig.provider === "bedrock" && (
                    <div className="space-y-2.5 p-3 rounded-lg bg-bg-dark/80 border border-slate-800 animate-fade-in">
                      <div className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider">
                        Amazon Bedrock AWS Connection Settings
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-400 uppercase">AWS Region</label>
                          <input
                            type="text"
                            value={aiConfig.awsRegion || ""}
                            onChange={(e) => setAiConfig({ ...aiConfig, awsRegion: e.target.value })}
                            placeholder="e.g. us-east-1"
                            className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/40"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-400 uppercase">Bedrock Model ID</label>
                          <input
                            type="text"
                            value={aiConfig.modelName || ""}
                            onChange={(e) => setAiConfig({ ...aiConfig, modelName: e.target.value })}
                            placeholder="anthropic.claude-3-5-sonnet-20241022-v2:0"
                            className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/40"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-400 uppercase">AWS Access Key ID</label>
                          <input
                            type="password"
                            value={aiConfig.awsAccessKeyId || ""}
                            onChange={(e) => setAiConfig({ ...aiConfig, awsAccessKeyId: e.target.value })}
                            placeholder="AKIAIOSFODNN7EXAMPLE"
                            className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/40"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-400 uppercase">AWS Secret Access Key</label>
                          <input
                            type="password"
                            value={aiConfig.awsSecretAccessKey || ""}
                            onChange={(e) => setAiConfig({ ...aiConfig, awsSecretAccessKey: e.target.value })}
                            placeholder="wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY"
                            className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/40"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Azure AI Foundry Specific Fields */}
                  {aiConfig.provider === "azure_foundry" && (
                    <div className="space-y-2.5 p-3 rounded-lg bg-bg-dark/80 border border-slate-800 animate-fade-in">
                      <div className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider">
                        Azure AI Foundry / Azure OpenAI Settings
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-400 uppercase">Azure Endpoint URL</label>
                          <input
                            type="text"
                            value={aiConfig.azureEndpoint || ""}
                            onChange={(e) => setAiConfig({ ...aiConfig, azureEndpoint: e.target.value })}
                            placeholder="https://my-foundry.openai.azure.com/"
                            className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/40"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-400 uppercase">Deployment Name</label>
                          <input
                            type="text"
                            value={aiConfig.azureDeploymentName || ""}
                            onChange={(e) => setAiConfig({ ...aiConfig, azureDeploymentName: e.target.value })}
                            placeholder="e.g. gpt-4o-deployment"
                            className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/40"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-400 uppercase">Azure API Key</label>
                          <input
                            type="password"
                            value={aiConfig.azureApiKey || ""}
                            onChange={(e) => setAiConfig({ ...aiConfig, azureApiKey: e.target.value })}
                            placeholder="3f7a1bxxxxxxxxxxxxxxxxxxxxxxxx"
                            className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/40"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-400 uppercase">API Version</label>
                          <input
                            type="text"
                            value={aiConfig.azureApiVersion || "2024-08-01-preview"}
                            onChange={(e) => setAiConfig({ ...aiConfig, azureApiVersion: e.target.value })}
                            placeholder="2024-08-01-preview"
                            className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/40"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* GCP Vertex AI Specific Fields */}
                  {aiConfig.provider === "gcp_vertex" && (
                    <div className="space-y-2.5 p-3 rounded-lg bg-bg-dark/80 border border-slate-800 animate-fade-in">
                      <div className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider">
                        GCP Vertex AI Connection Settings
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-400 uppercase">GCP Project ID</label>
                          <input
                            type="text"
                            value={aiConfig.gcpProjectId || ""}
                            onChange={(e) => setAiConfig({ ...aiConfig, gcpProjectId: e.target.value })}
                            placeholder="my-gcp-project-id"
                            className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/40"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-400 uppercase">Location / Region</label>
                          <input
                            type="text"
                            value={aiConfig.gcpLocation || "us-central1"}
                            onChange={(e) => setAiConfig({ ...aiConfig, gcpLocation: e.target.value })}
                            placeholder="us-central1"
                            className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/40"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-400 uppercase">Service Account Key / Token</label>
                          <input
                            type="password"
                            value={aiConfig.gcpAuthToken || ""}
                            onChange={(e) => setAiConfig({ ...aiConfig, gcpAuthToken: e.target.value })}
                            placeholder="Bearer ya29.a0Axxxxxxxx"
                            className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/40"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-400 uppercase">Vertex Model Name</label>
                          <input
                            type="text"
                            value={aiConfig.modelName || "gemini-1.5-pro"}
                            onChange={(e) => setAiConfig({ ...aiConfig, modelName: e.target.value })}
                            placeholder="gemini-1.5-pro"
                            className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/40"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Standard OpenAI / Anthropic / Custom / Gemini Fields */}
                  {(aiConfig.provider === "openai" || aiConfig.provider === "anthropic" || aiConfig.provider === "custom" || aiConfig.provider === "gemini") && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase flex items-center justify-between">
                          <span>API Access Key</span>
                          <span className="text-[9px] text-slate-500 font-normal">Stored securely</span>
                        </label>
                        <input
                          type="password"
                          value={aiConfig.apiKey || ""}
                          onChange={(e) => setAiConfig({ ...aiConfig, apiKey: e.target.value })}
                          placeholder={aiConfig.provider === "gemini" ? "Optional (using standard key)" : "sk-xxxxxxxxxxxxxxxxxxxx"}
                          className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3.5 py-2 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/40"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase">
                          {aiConfig.provider === "custom" ? "Custom Endpoint URL" : "Model Name Override"}
                        </label>
                        <input
                          type="text"
                          value={aiConfig.provider === "custom" ? (aiConfig.customEndpoint || "") : (aiConfig.modelName || "")}
                          onChange={(e) =>
                            aiConfig.provider === "custom"
                              ? setAiConfig({ ...aiConfig, customEndpoint: e.target.value })
                              : setAiConfig({ ...aiConfig, modelName: e.target.value })
                          }
                          placeholder={
                            aiConfig.provider === "custom"
                              ? "https://api.myproxy.com/v1"
                              : aiConfig.provider === "openai"
                              ? "gpt-4o"
                              : aiConfig.provider === "anthropic"
                              ? "claude-3-5-sonnet-20241022"
                              : "gemini-3.5-flash"
                          }
                          className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3.5 py-2 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/40"
                        />
                      </div>
                    </div>
                  )}

                  <div className="p-2.5 rounded-lg border border-slate-800/80 bg-slate-900/40 flex items-start gap-2 text-[10px] text-slate-500 leading-normal">
                    <ShieldAlert className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />
                    <span>Credentials never touch client local storage and are proxied 100% server-side via custom endpoints.</span>
                  </div>
                </div>
              </div>
            </section>

            {/* Configuration Panels */}
            <section className="space-y-4">
              <SystemInstructionsPanel
                settings={settings}
                onSettingsChange={setSettings}
                customDirectives={customDirectives}
                onCustomDirectivesChange={setCustomDirectives}
              />
            </section>

            {/* Action Trigger */}
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={handleStartGeneration}
                className="w-full sm:w-auto px-8 py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold rounded-xl text-sm flex items-center justify-center gap-2.5 transition-all shadow-md active:scale-95 cursor-pointer"
              >
                <span>Synthesize Playwright Code</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </main>
        )}

        {/* STATE 2: LOADING / GENERATING SPINNER SCREEN */}
        {flowState === "generating" && (
          <main className="min-h-[400px] flex flex-col items-center justify-center text-center space-y-6 bg-panel-dark border border-slate-800 rounded-3xl p-12">
            <div className="relative flex items-center justify-center">
              {/* Outer double glowing spinning circles */}
              <div className="w-16 h-16 border-4 border-indigo-500/10 border-t-indigo-500 rounded-full animate-spin" />
              <div className="absolute w-22 h-22 border border-dashed border-indigo-500/20 rounded-full animate-pulse" />
            </div>

            <div className="space-y-2 max-w-md">
              <h3 className="text-base font-bold text-white tracking-tight">
                Synthesizing QA Repository
              </h3>
              <p className="text-xs text-slate-400 font-mono min-h-[1.5rem] leading-relaxed">
                {loadingStep}
              </p>
            </div>

            <div className="text-[10px] text-slate-500 font-semibold tracking-widest uppercase animate-pulse">
              Generating with PlayQ Automation Orchestrator
            </div>
          </main>
        )}

        {/* STATE 3: GENERATED CODE WORKSPACE EXPLORER */}
        {flowState === "workspace" && workspace && (
          <main className="space-y-6 animate-fade-in">
            {/* Header / Back Action */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-indigo-400" />
                <span className="text-xs font-semibold text-indigo-400 uppercase tracking-wider">
                  Generation Compiled Successfully
                </span>
              </div>
              <button
                onClick={handleReset}
                className="text-xs text-slate-400 hover:text-slate-200 border border-slate-800 hover:border-slate-700 bg-panel-dark px-3.5 py-1.5 rounded-lg transition-all font-medium cursor-pointer"
              >
                Start new repository
              </button>
            </div>

            {/* Comprehensive visual explorer component */}
            <WorkspaceViewer workspace={workspace} />
          </main>
        )}

      </div>

      {/* Humble professional credit footer */}
      <footer className="max-w-7xl mx-auto px-4 py-8 border-t border-slate-900 text-center text-[11px] text-slate-600 font-medium">
        PlayQ QA Automation Code Gen Agent • Built with high-fidelity React, Node, and Gemini models.
      </footer>
    </div>
  );
}
