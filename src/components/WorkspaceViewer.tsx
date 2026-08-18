import { useState } from "react";
import { Folder, File, Code, HelpCircle, Copy, Check, Download, Layers, PlayCircle, Cpu, Eye, AlertTriangle, GitBranch, GitMerge, GitPullRequest, FileCheck, CheckCircle2, AlertCircle, Database, Table, Sparkles, Sliders, Plus, Trash2, FileSpreadsheet, FileJson, RefreshCw, Crosshair } from "lucide-react";
import JSZip from "jszip";
import { Workspace, GeneratedFile } from "../types";
import SelectorInspector from "./SelectorInspector";
import GitHubIntegration from "./GitHubIntegration";

interface WorkspaceViewerProps {
  workspace: Workspace;
}

export default function WorkspaceViewer({ workspace }: WorkspaceViewerProps) {
  const { files, pageObjectsMap, scenarios, summary, errorsAndWarnings, summaryReport } = workspace;
  
  // State for workspace files (can be augmented by user adding generated mock data files)
  const [workspaceFiles, setWorkspaceFiles] = useState<GeneratedFile[]>(files);

  const [selectedFilePath, setSelectedFilePath] = useState<string>(
    files.find((f) => f.path.endsWith(".spec.ts"))?.path || files[0]?.path || ""
  );
  const [activeTab, setActiveTab] = useState<"code" | "pom-map" | "instructions" | "qa-audit" | "mock-data" | "selector-verifier" | "git-upload">("code");
  const [copiedFilePath, setCopiedFilePath] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  // Git repo integration state
  const [gitConfig, setGitConfig] = useState({
    repoUrl: "",
    branch: "main",
    token: "",
  });
  const [gitUploading, setGitUploading] = useState(false);
  const [gitSuccess, setGitSuccess] = useState<string | null>(null);
  const [gitError, setGitError] = useState<string | null>(null);

  // Mock Test Data Generator State
  const [dataGenConfig, setDataGenConfig] = useState({
    format: "json" as "json" | "csv",
    recordCount: 10,
    includeEdgeCases: true,
    includeNegativeCases: true,
    filePath: "data/test-data.json",
  });
  const [mockDataGenerating, setMockDataGenerating] = useState(false);
  const [generatedMockData, setGeneratedMockData] = useState<{
    filePath: string;
    fileName: string;
    format: "json" | "csv";
    content: string;
    records: Array<Record<string, any>>;
    playwrightSnippet: string;
  } | null>(null);
  const [dataViewMode, setDataViewMode] = useState<"table" | "raw" | "snippet">("table");
  const [mockDataSuccessMsg, setMockDataSuccessMsg] = useState<string | null>(null);

  // Selected file from workspaceFiles
  const selectedFile = workspaceFiles.find((f) => f.path === selectedFilePath);

  // Auto-detected schema fields from requirement scenarios & page objects
  const autoDetectedFields = (() => {
    const fieldsSet = new Set<string>(["testCaseId", "testCaseName", "category"]);
    scenarios?.forEach((sc) => {
      sc.steps.forEach((step) => {
        const text = step.text.toLowerCase();
        if (text.includes("username") || text.includes("user")) fieldsSet.add("username");
        if (text.includes("password") || text.includes("pass")) fieldsSet.add("password");
        if (text.includes("email")) fieldsSet.add("email");
        if (text.includes("search") || text.includes("query")) fieldsSet.add("searchQuery");
        if (text.includes("product") || text.includes("item")) fieldsSet.add("productName");
        if (text.includes("price") || text.includes("amount")) fieldsSet.add("amount");
        if (text.includes("quantity") || text.includes("count")) fieldsSet.add("quantity");
        if (text.includes("card") || text.includes("payment")) fieldsSet.add("cardNumber");
        if (text.includes("address")) fieldsSet.add("address");
      });
    });
    pageObjectsMap?.forEach((po) => {
      po.locators.forEach((loc) => {
        const name = loc.name.toLowerCase();
        if (name.includes("user")) fieldsSet.add("username");
        if (name.includes("pass")) fieldsSet.add("password");
        if (name.includes("email")) fieldsSet.add("email");
        if (name.includes("search")) fieldsSet.add("searchQuery");
        if (name.includes("card")) fieldsSet.add("cardNumber");
      });
    });
    fieldsSet.add("expectedStatus");
    fieldsSet.add("notes");
    return Array.from(fieldsSet);
  })();

  // Group workspaceFiles into directories for file-tree presentation
  const getFileTree = () => {
    const tree: { [key: string]: string[] } = { "/": [] };
    workspaceFiles.forEach((f) => {
      const parts = f.path.split("/");
      if (parts.length === 1) {
        tree["/"].push(f.path);
      } else {
        const folder = parts.slice(0, parts.length - 1).join("/");
        if (!tree[folder]) {
          tree[folder] = [];
        }
        tree[folder].push(f.path);
      }
    });
    return tree;
  };

  const fileTree = getFileTree();

  const handleCopyCode = async (content: string, path: string) => {
    await navigator.clipboard.writeText(content);
    setCopiedFilePath(path);
    setTimeout(() => setCopiedFilePath(null), 1500);
  };

  const handleDownloadZip = async () => {
    setDownloading(true);
    try {
      const zip = new JSZip();
      
      // Pack all workspace files (including any generated mock test data)
      workspaceFiles.forEach((file) => {
        zip.file(file.path, file.content);
      });

      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "playq-playwright-repository.zip";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("ZIP creation failed:", err);
    } finally {
      setDownloading(false);
    }
  };

  const handleGitUpload = async () => {
    if (!gitConfig.repoUrl) {
      setGitError("Repository URL is required.");
      return;
    }
    setGitUploading(true);
    setGitSuccess(null);
    setGitError(null);
    try {
      const response = await fetch("/api/git/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          files: workspaceFiles,
          repoUrl: gitConfig.repoUrl,
          branch: gitConfig.branch,
          token: gitConfig.token,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || data.stderr || "Failed to upload to remote repository.");
      }
      setGitSuccess("Code repository has been compiled, initialized, and pushed directly to origin/" + gitConfig.branch + "!");
    } catch (err: any) {
      setGitError(err.message || "An unexpected error occurred during repository push.");
    } finally {
      setGitUploading(false);
    }
  };

  // Trigger Mock Test Data generation call
  const handleGenerateMockData = async () => {
    setMockDataGenerating(true);
    setMockDataSuccessMsg(null);
    const formatExt = dataGenConfig.format === "csv" ? "csv" : "json";
    const targetFilePath = `data/test-data.${formatExt}`;

    try {
      const response = await fetch("/api/generate-mock-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenarios,
          pageObjectsMap,
          format: dataGenConfig.format,
          recordCount: dataGenConfig.recordCount,
          includeEdgeCases: dataGenConfig.includeEdgeCases,
          includeNegativeCases: dataGenConfig.includeNegativeCases,
          customFields: autoDetectedFields,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to generate mock test data.");
      }
      setGeneratedMockData({
        ...data,
        filePath: targetFilePath,
        fileName: `test-data.${formatExt}`,
      });
    } catch (err: any) {
      console.error("Mock data generation failed:", err);
    } finally {
      setMockDataGenerating(false);
    }
  };

  // Add generated dataset & sample Playwright data-driven spec to workspaceFiles
  const handleAddDataToWorkspace = () => {
    if (!generatedMockData) return;
    const path = dataGenConfig.filePath || generatedMockData.filePath;
    const dataFile: GeneratedFile = {
      path,
      content: generatedMockData.content,
    };

    setWorkspaceFiles((prev) => {
      const idx = prev.findIndex((f) => f.path === path);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = dataFile;
        return copy;
      }
      return [...prev, dataFile];
    });

    if (generatedMockData.playwrightSnippet) {
      const specPath = "tests/data-driven-tests.spec.ts";
      setWorkspaceFiles((prev) => {
        if (prev.some((f) => f.path === specPath)) return prev;
        return [...prev, { path: specPath, content: generatedMockData.playwrightSnippet }];
      });
    }

    setSelectedFilePath(path);
    setMockDataSuccessMsg(`Successfully added "${path}" and data-driven spec "tests/data-driven-tests.spec.ts" to Workspace files!`);
    setTimeout(() => setMockDataSuccessMsg(null), 4000);
  };

  const handleDownloadDataFile = () => {
    if (!generatedMockData) return;
    const blob = new Blob([generatedMockData.content], {
      type: generatedMockData.format === "json" ? "application/json" : "text/csv",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = generatedMockData.fileName || `test-data.${generatedMockData.format}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Warning metrics count helper
  const totalWarnings = errorsAndWarnings?.filter(e => e.severity === "warning").length || 0;
  const totalErrors = errorsAndWarnings?.filter(e => e.severity === "error").length || 0;

  return (
    <div className="space-y-6" id="workspace-viewer">
      {/* Top action bar */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between p-4 rounded-xl bg-panel-dark border border-slate-800 gap-4">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Cpu className="w-4 h-4 text-indigo-400" />
            <span>Generated PlayQ Quality Repo</span>
          </h3>
          <p className="text-xs text-slate-400 max-w-xl">
            This repository incorporates modular Page Objects, custom Playwright page fixtures, and test specifications reflecting your requirements.
          </p>
        </div>
        <div className="flex gap-2 w-full md:w-auto">
          <button
            onClick={() => setActiveTab("git-upload")}
            className="flex-1 md:flex-none px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-lg text-xs flex items-center justify-center gap-2 border border-slate-700 cursor-pointer"
          >
            <GitBranch className="w-4 h-4 text-indigo-400" />
            <span>Push to Repo</span>
          </button>
          <button
            onClick={handleDownloadZip}
            disabled={downloading}
            className="flex-1 md:flex-none px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-800 text-white font-bold rounded-lg text-xs flex items-center justify-center gap-2 transition-all shadow-sm active:scale-95 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {downloading ? "Compiling ZIP..." : "Download Repo (.zip)"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: File tree (4 cols) */}
        <div className="xl:col-span-3 bg-panel-dark border border-slate-800 rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Workspace Files
            </h4>
            <span className="text-[10px] text-slate-400 font-mono bg-bg-dark border border-slate-800 px-1.5 py-0.5 rounded">
              {workspaceFiles.length} Files
            </span>
          </div>

          <div className="space-y-3 font-mono text-xs select-none">
            {Object.keys(fileTree).map((folderName) => {
              const isRoot = folderName === "/";
              return (
                <div key={folderName} className="space-y-1">
                  {!isRoot && (
                    <div className="flex items-center gap-2 text-slate-400 font-semibold px-1 py-1">
                      <Folder className="w-3.5 h-3.5 text-indigo-500/80" />
                      <span>{folderName}</span>
                    </div>
                  )}
                  <div className={`space-y-0.5 ${!isRoot ? "pl-4 border-l border-slate-800/60" : ""}`}>
                    {fileTree[folderName].map((filePath) => {
                      const fileName = filePath.split("/").pop() || filePath;
                      const isSelected = filePath === selectedFilePath;
                      return (
                        <button
                          key={filePath}
                          onClick={() => {
                            setSelectedFilePath(filePath);
                            setActiveTab("code");
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md transition-all text-left cursor-pointer ${
                            isSelected
                              ? "bg-indigo-500/10 text-indigo-400 border-l-2 border-indigo-500 font-medium pl-2"
                              : "text-slate-400 hover:bg-bar-dark hover:text-slate-200"
                          }`}
                        >
                          <span className="flex items-center gap-2 truncate">
                            {filePath.endsWith(".json") ? (
                              <FileJson className={`w-3.5 h-3.5 shrink-0 ${isSelected ? "text-amber-400" : "text-amber-500/70"}`} />
                            ) : filePath.endsWith(".csv") ? (
                              <FileSpreadsheet className={`w-3.5 h-3.5 shrink-0 ${isSelected ? "text-emerald-400" : "text-emerald-500/70"}`} />
                            ) : (
                              <File className={`w-3.5 h-3.5 shrink-0 ${isSelected ? "text-indigo-400" : "text-slate-500"}`} />
                            )}
                            <span className="truncate">{fileName}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN: Interactive Panel & Workspace Tabs (9 cols) */}
        <div className="xl:col-span-9 bg-panel-dark border border-slate-800 rounded-xl overflow-hidden flex flex-col h-full min-h-[500px]">
          {/* Workspace Tab Headers */}
          <div className="border-b border-slate-800 bg-bar-dark px-4 flex items-center justify-between overflow-x-auto whitespace-nowrap">
            <div className="flex gap-1.5 -mb-px">
              <button
                onClick={() => setActiveTab("code")}
                className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
                  activeTab === "code"
                    ? "border-indigo-500 text-indigo-400"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <Code className="w-4 h-4" />
                <span>Source Code</span>
              </button>

              <button
                onClick={() => setActiveTab("pom-map")}
                className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
                  activeTab === "pom-map"
                    ? "border-indigo-500 text-indigo-400"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <Layers className="w-4 h-4" />
                <span>POM Step Mapping</span>
              </button>

              <button
                onClick={() => setActiveTab("qa-audit")}
                className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition-all cursor-pointer relative ${
                  activeTab === "qa-audit"
                    ? "border-indigo-500 text-indigo-400"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <AlertTriangle className="w-4 h-4" />
                <span>QA Audit & Reports</span>
                {(totalErrors > 0 || totalWarnings > 0) && (
                  <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-rose-500/20 text-rose-400 text-[9px] font-bold border border-rose-500/30">
                    {totalErrors + totalWarnings}
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab("mock-data")}
                className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition-all cursor-pointer relative ${
                  activeTab === "mock-data"
                    ? "border-indigo-500 text-indigo-400"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <Database className="w-4 h-4 text-emerald-400" />
                <span>Mock Test Data</span>
                <span className="px-1.5 py-0.2 bg-emerald-500/20 text-emerald-300 text-[9px] font-bold rounded-full border border-emerald-500/30">
                  Data-Driven
                </span>
              </button>

              <button
                onClick={() => setActiveTab("selector-verifier")}
                className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition-all cursor-pointer relative ${
                  activeTab === "selector-verifier"
                    ? "border-indigo-500 text-indigo-400"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <Crosshair className="w-4 h-4 text-indigo-400" />
                <span>Selector Inspector</span>
                <span className="px-1.5 py-0.2 bg-indigo-500/20 text-indigo-300 text-[9px] font-bold rounded-full border border-indigo-500/30">
                  DOM Verifier
                </span>
              </button>

              <button
                onClick={() => setActiveTab("git-upload")}
                className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
                  activeTab === "git-upload"
                    ? "border-indigo-500 text-indigo-400"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <GitBranch className="w-4 h-4 text-indigo-400" />
                <span>GitHub Sync</span>
                <span className="px-1.5 py-0.2 bg-emerald-500/20 text-emerald-300 text-[9px] font-bold rounded-full border border-emerald-500/30">
                  Direct Push
                </span>
              </button>

              <button
                onClick={() => setActiveTab("instructions")}
                className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
                  activeTab === "instructions"
                    ? "border-indigo-500 text-indigo-400"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <PlayCircle className="w-4 h-4" />
                <span>How to Execute</span>
              </button>
            </div>

            {selectedFile && activeTab === "code" && (
              <button
                onClick={() => handleCopyCode(selectedFile.content, selectedFile.path)}
                className="p-1.5 hover:bg-slate-800/80 rounded border border-slate-800 text-slate-400 hover:text-slate-200 transition-all flex items-center gap-1.5 text-[10px] font-mono font-bold cursor-pointer"
              >
                {copiedFilePath === selectedFile.path ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-indigo-400" />
                    <span className="text-indigo-400">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy File</span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* TAB 1: SOURCE CODE VIEW */}
          {activeTab === "code" && selectedFile && (
            <div className="flex-1 p-0 flex flex-col font-mono text-xs overflow-auto">
              {/* File Info Bar */}
              <div className="bg-[#111418] border-b border-slate-800 px-4 py-2 flex items-center justify-between text-[11px] text-slate-400">
                <span>Path: <strong className="text-slate-200">{selectedFile.path}</strong></span>
                <span>Type: <strong className="text-slate-200">{selectedFile.path.split(".").pop()}</strong></span>
              </div>
              {/* Code Panel */}
              <div className="flex-1 bg-[#090a0c] p-5 leading-relaxed text-slate-300 overflow-auto whitespace-pre font-mono relative min-h-[400px]">
                {selectedFile.content.split("\n").map((line, idx) => (
                  <div key={idx} className="flex hover:bg-bar-dark/30 -mx-5 px-5">
                    <span className="w-8 shrink-0 text-slate-600 text-right pr-4 select-none border-r border-slate-800 mr-4 font-mono">
                      {idx + 1}
                    </span>
                    <span className="break-all">{line || " "}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: POM STEP MAPPING VIEW */}
          {activeTab === "pom-map" && (
            <div className="p-6 space-y-6 flex-1 overflow-auto font-sans">
              <div className="p-4 bg-indigo-500/5 border border-indigo-500/20 rounded-lg space-y-1">
                <h4 className="text-xs font-semibold text-indigo-400 flex items-center gap-1.5">
                  <Eye className="w-4 h-4" />
                  <span>How PlayQ maps steps directly to Page Objects</span>
                </h4>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  The PlayQ automation approach links requirements directly to reusable action methods on your Page Objects. This prevents code repetition and separates selectors from test scripts. See the mappings extracted from your test scenarios:
                </p>
              </div>

              {/* Scenarios Mapping */}
              <div className="space-y-4">
                <h5 className="text-xs font-semibold text-slate-300 flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
                  <span>Test Scenarios & POM Mappings</span>
                </h5>

                {scenarios && scenarios.length > 0 ? (
                  <div className="space-y-4">
                    {scenarios.map((sc, sIdx) => (
                      <div key={sc.id || sIdx} className="bg-[#111418] border border-slate-800 rounded-lg p-4 space-y-3">
                        <div className="space-y-0.5">
                          <h6 className="text-xs font-bold text-slate-200">{sc.title}</h6>
                          {sc.description && <p className="text-[11px] text-slate-400">{sc.description}</p>}
                        </div>

                        <div className="space-y-2.5">
                          {sc.steps.map((step, stepIdx) => (
                            <div
                              key={step.id || stepIdx}
                              className="flex flex-col md:flex-row md:items-center justify-between p-2.5 rounded border border-slate-800 bg-bg-dark/60 text-xs gap-3"
                            >
                              <div className="flex items-start gap-2 max-w-lg">
                                <span className="px-1.5 py-0.5 bg-bg-dark text-slate-500 rounded text-[9px] font-mono font-bold uppercase shrink-0 mt-0.5">
                                  Step {stepIdx + 1}
                                </span>
                                <span className="text-slate-300 leading-normal">{step.text}</span>
                              </div>

                              {step.status === "mapped" ? (
                                <div className="flex items-center gap-2 shrink-0 font-mono text-[11px]">
                                  <span className="px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 text-[10px] font-bold uppercase">
                                    {step.mappedPage}
                                  </span>
                                  <span className="text-slate-500">→</span>
                                  <span className="bg-bg-dark px-2 py-1 border border-slate-800 text-slate-300 rounded text-[10px]">
                                    {step.mappedAction}
                                  </span>
                                </div>
                              ) : (
                                <span className="px-2 py-0.5 rounded bg-bg-dark text-slate-500 text-[10px] uppercase font-mono font-bold self-start md:self-auto">
                                  Unmapped / Helper Action
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-slate-500 text-xs">
                    No scenarios were extracted. Try adjusting requirements to be more structured.
                  </div>
                )}
              </div>

              {/* Page Objects Visual Layout */}
              <div className="space-y-4 pt-4 border-t border-slate-800/60 font-sans">
                <h5 className="text-xs font-semibold text-slate-300 flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
                  <span>Modular Page Objects Model Map</span>
                </h5>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {pageObjectsMap && pageObjectsMap.map((po, idx) => (
                    <div key={idx} className="bg-bar-dark border border-slate-800 rounded-lg p-4 space-y-3.5">
                      <div className="space-y-1">
                        <span className="px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 text-[10px] font-bold uppercase font-mono">
                          Page Object Class
                        </span>
                        <h6 className="text-sm font-extrabold text-slate-200 mt-1">{po.pageName}</h6>
                        <p className="text-[11px] text-slate-400 leading-normal">{po.description}</p>
                      </div>

                      {/* Locators list */}
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                          Selectors / Elements
                        </span>
                        <div className="space-y-1 font-mono">
                          {po.locators.map((loc, lIdx) => (
                            <div key={lIdx} className="flex items-center justify-between p-1.5 rounded bg-bg-dark border border-slate-800 text-[10px]">
                              <span className="text-indigo-400 font-medium">this.{loc.name}</span>
                              <span className="text-slate-500 truncate max-w-xs">{loc.selector}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Actions list */}
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                          Actions / Methods
                        </span>
                        <div className="space-y-1">
                          {po.actions.map((act, aIdx) => (
                            <div key={aIdx} className="p-2 rounded bg-bg-dark border border-slate-800 space-y-1 text-[11px]">
                              <div className="font-mono text-indigo-400 font-medium">
                                {act.name}()
                              </div>
                              <p className="text-[10px] text-slate-400">{act.description}</p>
                              <pre className="font-mono text-[9px] text-slate-500 bg-[#090a0c] p-1 rounded overflow-x-auto border border-slate-800">
                                {act.code}
                              </pre>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: COGNITIVE AUDITING WARNINGS & SUMMARY REPORT */}
          {activeTab === "qa-audit" && (
            <div className="p-6 space-y-6 flex-1 overflow-auto animate-fade-in font-sans">
              {/* Summary Metric Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-emerald-400 tracking-wider">Conversions Successful</span>
                  <div className="text-2xl font-extrabold text-white font-mono">
                    {summaryReport?.successfulConversionsCount ?? scenarios?.length ?? 0}
                  </div>
                  <p className="text-[10px] text-slate-400">Requirements fully parsed & mapped to POM</p>
                </div>
                <div className="p-4 rounded-xl border border-amber-500/20 bg-amber-500/5 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-amber-400 tracking-wider">Audited Warnings</span>
                  <div className="text-2xl font-extrabold text-white font-mono">
                    {summaryReport?.warningsCount ?? totalWarnings}
                  </div>
                  <p className="text-[10px] text-slate-400">Unclear locators or step ambiguities flagged</p>
                </div>
                <div className="p-4 rounded-xl border border-rose-500/20 bg-rose-500/5 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-rose-400 tracking-wider">Audited Errors</span>
                  <div className="text-2xl font-extrabold text-white font-mono">
                    {summaryReport?.errorsCount ?? totalErrors}
                  </div>
                  <p className="text-[10px] text-slate-400">Parsing errors or mapping conflicts found</p>
                </div>
              </div>

              {/* Warning Log and Audi Details */}
              <div className="space-y-4">
                <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">Cognitive QA Audited Logs</h4>
                
                {errorsAndWarnings && errorsAndWarnings.length > 0 ? (
                  <div className="space-y-3.5">
                    {errorsAndWarnings.map((issue) => {
                      const isError = issue.severity === "error";
                      const isWarning = issue.severity === "warning";
                      return (
                        <div
                          key={issue.id}
                          className={`p-4 rounded-xl border flex gap-3.5 items-start ${
                            isError
                              ? "border-rose-500/20 bg-rose-500/5 text-rose-200"
                              : isWarning
                              ? "border-amber-500/20 bg-amber-500/5 text-amber-200"
                              : "border-blue-500/20 bg-blue-500/5 text-blue-200"
                          }`}
                        >
                          <div className="mt-0.5 shrink-0">
                            {isError ? (
                              <AlertCircle className="w-5 h-5 text-rose-400" />
                            ) : (
                              <AlertTriangle className="w-5 h-5 text-amber-400" />
                            )}
                          </div>
                          <div className="space-y-1.5 flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full ${
                                isError
                                  ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                                  : isWarning
                                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                                  : "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                              }`}>
                                {issue.severity}
                              </span>
                              <span className="text-[10px] font-mono text-slate-400 bg-bg-dark border border-slate-800 px-1.5 py-0.5 rounded uppercase">
                                Category: {issue.category}
                              </span>
                              {issue.context && (
                                <span className="text-[10px] text-slate-400 font-mono truncate">
                                  Context: {issue.context}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-300 leading-relaxed font-sans font-medium">
                              {issue.message}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-6 text-center border border-slate-800 bg-bg-dark/40 rounded-xl text-xs text-slate-500 font-medium">
                    No parsing warnings, ambiguous locators, or conflicts found! Your input requirements are 100% clean.
                  </div>
                )}
              </div>

              {/* Manual Review Items List */}
              <div className="space-y-3 pt-4 border-t border-slate-800/60">
                <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                  <FileCheck className="w-4 h-4 text-emerald-400" />
                  <span>Manual Review Items for Automation Engineers</span>
                </h4>
                <p className="text-xs text-slate-400 leading-normal">
                  Our QA Agent identified the following components that require physical verification or confirmation by a manual QA Engineer:
                </p>

                {summaryReport?.manualReviewItems && summaryReport.manualReviewItems.length > 0 ? (
                  <ul className="space-y-2.5">
                    {summaryReport.manualReviewItems.map((item, idx) => (
                      <li key={idx} className="p-3 rounded-lg border border-slate-800 bg-[#111418] text-xs text-slate-300 flex items-start gap-2.5">
                        <span className="text-emerald-400 font-mono font-bold">{idx + 1}.</span>
                        <span className="leading-relaxed">{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="p-4 bg-bg-dark/20 border border-slate-800 rounded-lg text-xs text-slate-500 text-center">
                    No items flagged for manual reviews. Your repository is 100% ready to execute.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: MOCK TEST DATA GENERATOR FOR DATA-DRIVEN TESTING */}
          {activeTab === "mock-data" && (
            <div className="p-6 space-y-6 flex-1 overflow-auto animate-fade-in font-sans">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
                <div className="space-y-1">
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    <Database className="w-4 h-4 text-emerald-400" />
                    <span>Mock Test Data Generator for Data-Driven Playwright Tests</span>
                  </h4>
                  <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
                    Synthesize structured test datasets (JSON or CSV) based on fields extracted from your test scenarios. Parameterize Playwright tests with valid inputs, boundary limits, and negative edge cases.
                  </p>
                </div>
              </div>

              {/* Data Config Controls Card */}
              <div className="bg-[#111418] border border-slate-800 rounded-xl p-5 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Format Selector */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Target Output Format</label>
                    <div className="flex rounded-lg bg-bg-dark p-1 border border-slate-800 gap-1">
                      <button
                        type="button"
                        onClick={() => setDataGenConfig({
                          ...dataGenConfig,
                          format: "json",
                          filePath: "data/test-data.json"
                        })}
                        className={`flex-1 py-1.5 px-3 rounded text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          dataGenConfig.format === "json"
                            ? "bg-indigo-600 text-white shadow-sm"
                            : "text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        <FileJson className="w-3.5 h-3.5" />
                        <span>JSON (.json)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDataGenConfig({
                          ...dataGenConfig,
                          format: "csv",
                          filePath: "data/test-data.csv"
                        })}
                        className={`flex-1 py-1.5 px-3 rounded text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          dataGenConfig.format === "csv"
                            ? "bg-indigo-600 text-white shadow-sm"
                            : "text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        <span>CSV (.csv)</span>
                      </button>
                    </div>
                  </div>

                  {/* Record Count Selector */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Dataset Size (Record Count)</label>
                    <div className="flex rounded-lg bg-bg-dark p-1 border border-slate-800 gap-1">
                      {[5, 10, 25, 50].map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => setDataGenConfig({ ...dataGenConfig, recordCount: count })}
                          className={`flex-1 py-1.5 rounded text-xs font-bold transition-all cursor-pointer ${
                            dataGenConfig.recordCount === count
                              ? "bg-indigo-600 text-white"
                              : "text-slate-400 hover:text-slate-200"
                          }`}
                        >
                          {count}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Target File Path Input */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Workspace File Path</label>
                    <input
                      type="text"
                      value={dataGenConfig.filePath}
                      onChange={(e) => setDataGenConfig({ ...dataGenConfig, filePath: e.target.value })}
                      placeholder="data/test-data.json"
                      className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3.5 py-1.5 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/50"
                    />
                  </div>
                </div>

                {/* Boundary & Testing Strategy Options */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-800/60">
                  <label className="flex items-center gap-3 p-3 rounded-lg bg-bg-dark/60 border border-slate-800 cursor-pointer hover:border-slate-700">
                    <input
                      type="checkbox"
                      checked={dataGenConfig.includeEdgeCases}
                      onChange={(e) => setDataGenConfig({ ...dataGenConfig, includeEdgeCases: e.target.checked })}
                      className="w-4 h-4 accent-indigo-500 rounded"
                    />
                    <div className="space-y-0.5">
                      <span className="text-xs font-bold text-slate-200 block">Include Boundary Edge Cases</span>
                      <span className="text-[10px] text-slate-400 block leading-tight">
                        Generates max length strings, special characters (@#$%), boundary numbers, and unicode.
                      </span>
                    </div>
                  </label>

                  <label className="flex items-center gap-3 p-3 rounded-lg bg-bg-dark/60 border border-slate-800 cursor-pointer hover:border-slate-700">
                    <input
                      type="checkbox"
                      checked={dataGenConfig.includeNegativeCases}
                      onChange={(e) => setDataGenConfig({ ...dataGenConfig, includeNegativeCases: e.target.checked })}
                      className="w-4 h-4 accent-indigo-500 rounded"
                    />
                    <div className="space-y-0.5">
                      <span className="text-xs font-bold text-slate-200 block">Include Negative Test Data</span>
                      <span className="text-[10px] text-slate-400 block leading-tight">
                        Injects invalid email formats, wrong credentials, and expected error validation flags.
                      </span>
                    </div>
                  </label>
                </div>

                {/* Auto-detected Fields Display */}
                <div className="space-y-2 pt-2">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                    Auto-Detected Input Schema Fields ({autoDetectedFields.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {autoDetectedFields.map((field) => (
                      <span
                        key={field}
                        className="px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 font-mono text-[10px]"
                      >
                        {field}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Trigger Action */}
                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    disabled={mockDataGenerating}
                    onClick={handleGenerateMockData}
                    className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-800 text-white font-bold text-xs rounded-lg flex items-center gap-2 transition-all shadow-sm cursor-pointer"
                  >
                    {mockDataGenerating ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Synthesizing Test Dataset...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Generate Mock Test Dataset</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* SUCCESS NOTIFICATION */}
              {mockDataSuccessMsg && (
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs flex items-center gap-2.5 animate-fade-in">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="font-medium">{mockDataSuccessMsg}</span>
                </div>
              )}

              {/* GENERATED RESULTS DATA DISPLAY */}
              {generatedMockData && (
                <div className="bg-[#111418] border border-slate-800 rounded-xl overflow-hidden space-y-0">
                  {/* Results Action Bar */}
                  <div className="bg-bar-dark px-4 py-3 border-b border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white">
                        Generated Dataset: <span className="font-mono text-emerald-400">{generatedMockData.records.length} Records</span>
                      </span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-bg-dark text-slate-400 border border-slate-800 uppercase">
                        {generatedMockData.format}
                      </span>
                    </div>

                    {/* View Switcher & Action buttons */}
                    <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
                      <div className="flex rounded bg-bg-dark p-0.5 border border-slate-800">
                        <button
                          type="button"
                          onClick={() => setDataViewMode("table")}
                          className={`px-2.5 py-1 text-[11px] font-bold rounded flex items-center gap-1 transition-all cursor-pointer ${
                            dataViewMode === "table" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-slate-200"
                          }`}
                        >
                          <Table className="w-3.5 h-3.5" />
                          <span>Table</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDataViewMode("raw")}
                          className={`px-2.5 py-1 text-[11px] font-bold rounded flex items-center gap-1 transition-all cursor-pointer ${
                            dataViewMode === "raw" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-slate-200"
                          }`}
                        >
                          <Code className="w-3.5 h-3.5" />
                          <span>Raw Data</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDataViewMode("snippet")}
                          className={`px-2.5 py-1 text-[11px] font-bold rounded flex items-center gap-1 transition-all cursor-pointer ${
                            dataViewMode === "snippet" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-slate-200"
                          }`}
                        >
                          <PlayCircle className="w-3.5 h-3.5 text-indigo-300" />
                          <span>Playwright Spec</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={handleAddDataToWorkspace}
                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded flex items-center gap-1.5 transition-all cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Inject to Workspace</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleDownloadDataFile}
                        className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded border border-slate-700 flex items-center gap-1 cursor-pointer"
                        title="Download file"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* VIEW 1: TABLE VIEW */}
                  {dataViewMode === "table" && (
                    <div className="overflow-x-auto p-4">
                      <table className="w-full text-left font-mono text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-800 bg-bg-dark/80 text-slate-400 uppercase text-[10px]">
                            <th className="p-2.5 font-bold w-10">#</th>
                            {generatedMockData.records.length > 0 &&
                              Object.keys(generatedMockData.records[0]).map((key) => (
                                <th key={key} className="p-2.5 font-bold tracking-wider">
                                  {key}
                                </th>
                              ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {generatedMockData.records.map((row, idx) => {
                            const isEdge = row.category === "edge_case";
                            const isNeg = row.category === "negative";
                            return (
                              <tr
                                key={idx}
                                className={`hover:bg-slate-800/40 transition-colors ${
                                  isEdge ? "bg-amber-500/5" : isNeg ? "bg-rose-500/5" : ""
                                }`}
                              >
                                <td className="p-2.5 text-slate-500 text-[10px] font-bold">{idx + 1}</td>
                                {Object.keys(row).map((key) => {
                                  const val = String(row[key] ?? "");
                                  return (
                                    <td key={key} className="p-2.5 text-slate-300 max-w-xs truncate">
                                      {key === "category" ? (
                                        <span
                                          className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${
                                            isEdge
                                              ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                                              : isNeg
                                              ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                                              : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                          }`}
                                        >
                                          {val}
                                        </span>
                                      ) : (
                                        <span>{val}</span>
                                      )}
                                    </td>
                                  );
                                })}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* VIEW 2: RAW CODE DATA */}
                  {dataViewMode === "raw" && (
                    <div className="p-4 bg-[#090a0c] font-mono text-xs overflow-auto max-h-[400px]">
                      <div className="flex justify-end pb-2">
                        <button
                          onClick={() => handleCopyCode(generatedMockData.content, "raw-data")}
                          className="px-2.5 py-1 text-[10px] bg-slate-800 hover:bg-slate-700 text-slate-300 rounded border border-slate-700 flex items-center gap-1 cursor-pointer font-bold"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Copy Raw Content</span>
                        </button>
                      </div>
                      <pre className="text-slate-300 leading-relaxed whitespace-pre font-mono">
                        {generatedMockData.content}
                      </pre>
                    </div>
                  )}

                  {/* VIEW 3: PLAYWRIGHT SPEC SNIPPET */}
                  {dataViewMode === "snippet" && (
                    <div className="p-4 bg-[#090a0c] space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-indigo-400 font-sans">
                          Data-Driven Playwright TypeScript Integration Code
                        </span>
                        <button
                          onClick={() => handleCopyCode(generatedMockData.playwrightSnippet, "playwright-snippet")}
                          className="px-2.5 py-1 text-[10px] bg-slate-800 hover:bg-slate-700 text-slate-300 rounded border border-slate-700 flex items-center gap-1 cursor-pointer font-bold"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Copy Spec Code</span>
                        </button>
                      </div>
                      <pre className="text-slate-300 font-mono text-xs leading-relaxed p-4 rounded bg-bg-dark border border-slate-800 overflow-x-auto whitespace-pre">
                        {generatedMockData.playwrightSnippet}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB: DOM SELECTOR INSPECTOR & VERIFICATION TOOL */}
          {activeTab === "selector-verifier" && (
            <SelectorInspector
              workspace={workspace}
              workspaceFiles={workspaceFiles}
              setWorkspaceFiles={setWorkspaceFiles}
            />
          )}

          {/* TAB 5: GITHUB INTEGRATION & DIRECT SYNC */}
          {activeTab === "git-upload" && (
            <GitHubIntegration
              files={workspaceFiles}
              initialGitConfig={gitConfig}
              onGitConfigChange={setGitConfig}
            />
          )}

          {/* TAB 6: HOW TO EXECUTE INSTRUCTIONS */}
          {activeTab === "instructions" && (
            <div className="p-6 space-y-6 flex-1 overflow-auto text-sm text-slate-300 leading-relaxed max-w-3xl font-sans">
              <div className="space-y-2">
                <h4 className="text-sm font-bold text-white">How to Run Your PlayQ Automation Repo</h4>
                <p className="text-xs text-slate-400 leading-relaxed">
                  The generated codebase is self-contained. Follow these steps to run the test suite on your local machine using standard terminal commands.
                </p>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-indigo-400 block">1. Install Node.js Dependencies</span>
                  <p className="text-xs text-slate-400">Navigate to the unpacked folder in your terminal and run:</p>
                  <div className="bg-bg-dark p-3.5 rounded-lg border border-slate-800 font-mono text-xs flex items-center justify-between">
                    <span className="text-slate-300">npm install</span>
                    <button
                      onClick={() => handleCopyCode("npm install", "cmd1")}
                      className="text-[10px] hover:text-indigo-400 font-bold cursor-pointer"
                    >
                      Copy
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-semibold text-indigo-400 block">2. Install Playwright Browsers</span>
                  <p className="text-xs text-slate-400">Playwright manages its own binaries for chromium, firefox, and webkit:</p>
                  <div className="bg-bg-dark p-3.5 rounded-lg border border-slate-800 font-mono text-xs flex items-center justify-between">
                    <span className="text-slate-300">npx playwright install</span>
                    <button
                      onClick={() => handleCopyCode("npx playwright install", "cmd2")}
                      className="text-[10px] hover:text-indigo-400 font-bold cursor-pointer"
                    >
                      Copy
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-semibold text-indigo-400 block">3. Run the Automation Test Suite</span>
                  <p className="text-xs text-slate-400">Execute the tests against your application. It uses headless mode by default:</p>
                  <div className="bg-bg-dark p-3.5 rounded-lg border border-slate-800 font-mono text-xs flex items-center justify-between">
                    <span className="text-slate-300">npm test</span>
                    <button
                      onClick={() => handleCopyCode("npm test", "cmd3")}
                      className="text-[10px] hover:text-indigo-400 font-bold cursor-pointer"
                    >
                      Copy
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-semibold text-indigo-400 block">4. Generate & View Beautiful HTML Reports</span>
                  <p className="text-xs text-slate-400">If any failure happens, Playwright automatically saves a screenshot or trace which can be reviewed in the reporter:</p>
                  <div className="bg-bg-dark p-3.5 rounded-lg border border-slate-800 font-mono text-xs flex items-center justify-between">
                    <span className="text-slate-300">npx playwright show-report</span>
                    <button
                      onClick={() => handleCopyCode("npx playwright show-report", "cmd4")}
                      className="text-[10px] hover:text-indigo-400 font-bold cursor-pointer"
                    >
                      Copy
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-lg bg-panel-dark border border-slate-800 space-y-1">
                <span className="text-xs font-bold text-white block">Summary of Architecture:</span>
                <p className="text-[11px] text-slate-400 leading-normal font-sans">
                  {summary || "Your suite features modular selectors isolated inside Page Object properties, which allows you to modify selectors in a single place without editing your spec/test assertions. Tests extend the base Playwright context to pre-inject Page fixtures automatically."}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
