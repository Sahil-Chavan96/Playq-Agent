import React, { useState, useMemo } from "react";
import {
  Search,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Copy,
  Check,
  Eye,
  Sliders,
  Sparkles,
  Code,
  Target,
  Layers,
  Zap,
  Globe,
  RefreshCw,
  Plus,
  Edit2,
  Save,
  Info,
  ExternalLink,
  ShieldCheck,
  MousePointer,
  Crosshair
} from "lucide-react";
import { Workspace, GeneratedFile } from "../types";

interface SelectorInspectorProps {
  workspace: Workspace;
  workspaceFiles: GeneratedFile[];
  setWorkspaceFiles: React.Dispatch<React.SetStateAction<GeneratedFile[]>>;
}

export interface UIElementSuggestion {
  id: string;
  elementName: string;
  pageName: string;
  description: string;
  currentSelector: string;
  suggestedLocators: {
    type: "role" | "testid" | "label" | "text" | "css" | "xpath";
    strategy: string;
    playwrightCode: string;
    resiliency: "Optimal" | "Resilient" | "Brittle";
    description: string;
  }[];
  verificationStatus: "verified" | "multiple" | "not_found" | "unverified";
  matchedCount: number;
}

// Sample HTML Templates for DOM Verification Simulator
const DOM_TEMPLATES: Record<string, { label: string; html: string }> = {
  login: {
    label: "Login & Auth Page",
    html: `<form id="login-form" class="auth-container" data-testid="login-form">
  <div class="form-group">
    <label for="username">Username or Email</label>
    <input type="text" id="username" name="username" data-testid="username-input" class="form-control" placeholder="Enter username" />
  </div>
  <div class="form-group">
    <label for="password">Password</label>
    <input type="password" id="password" name="password" data-testid="password-input" class="form-control" placeholder="••••••••" />
  </div>
  <div class="form-actions">
    <button type="submit" id="login-btn" data-testid="login-submit-btn" class="btn btn-primary">Log in</button>
    <a href="/forgot-password" class="link-forgot">Forgot password?</a>
  </div>
  <div id="error-banner" data-testid="error-message-banner" class="alert alert-danger" style="display:none">
    Invalid credentials provided.
  </div>
</form>`
  },
  checkout: {
    label: "E-Commerce Checkout",
    html: `<div class="checkout-wrapper" data-testid="checkout-page">
  <h2 class="section-title">Payment & Shipping</h2>
  <div class="input-field">
    <label for="card-number">Card Number</label>
    <input type="text" id="card-number" data-testid="card-number-input" placeholder="4532 •••• •••• 8892" />
  </div>
  <div class="input-field">
    <label for="shipping-address">Shipping Address</label>
    <input type="text" id="shipping-address" data-testid="address-input" placeholder="123 Automation St" />
  </div>
  <div class="cart-summary font-bold">
    Total: <span id="cart-total" data-testid="cart-total-price">$129.99</span>
  </div>
  <button id="place-order-btn" data-testid="submit-order-button" class="btn btn-success">
    Place Order Now
  </button>
</div>`
  },
  dashboard: {
    label: "Search & Dashboard",
    html: `<div class="dashboard-root" data-testid="dashboard-header">
  <header class="navbar">
    <input type="search" id="search-bar" data-testid="search-input" placeholder="Search records..." />
    <button id="search-submit" data-testid="search-button" aria-label="Search">Search</button>
    <div class="user-profile" data-testid="user-avatar-menu">
      <span class="user-name">QA Admin</span>
    </div>
  </header>
  <main class="content-body">
    <button id="add-new-item" data-testid="create-new-button" class="btn">Create Item</button>
  </main>
</div>`
  }
};

export default function SelectorInspector({
  workspace,
  workspaceFiles,
  setWorkspaceFiles
}: SelectorInspectorProps) {
  const { pageObjectsMap, scenarios } = workspace;

  // Selected DOM Template for simulator
  const [selectedTemplateKey, setSelectedTemplateKey] = useState<string>("login");
  const [customHtml, setCustomHtml] = useState<string>(DOM_TEMPLATES.login.html);
  const [targetUrl, setTargetUrl] = useState<string>("https://example-app.com/login");

  // Search filter for elements
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedPageFilter, setSelectedPageFilter] = useState<string>("all");

  // Currently selected UI element for inspector detail
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);

  // Active testing locator string
  const [testLocatorInput, setTestLocatorInput] = useState<string>("");
  const [customLocatorOverrides, setCustomLocatorOverrides] = useState<Record<string, string>>({});

  // UI notifications
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [commitSuccessMsg, setCommitSuccessMsg] = useState<string | null>(null);

  // Construct UI Element List from Page Objects & Scenarios
  const uiElementsList = useMemo(() => {
    const list: UIElementSuggestion[] = [];

    if (pageObjectsMap && pageObjectsMap.length > 0) {
      pageObjectsMap.forEach((po) => {
        po.locators.forEach((loc) => {
          const id = `${po.pageName}-${loc.name}`;
          const currentSel = customLocatorOverrides[id] || loc.selector;
          const cleanName = loc.name.replace(/([A-Z])/g, " $1").toLowerCase();

          // Generate intelligent Playwright locators
          const suggestions: UIElementSuggestion["suggestedLocators"] = [];

          // 1. Role Locator
          if (cleanName.includes("button") || cleanName.includes("btn") || loc.selector.includes("button")) {
            const roleName = loc.name.replace(/(button|btn|submit)/gi, "").trim() || "Submit";
            suggestions.push({
              type: "role",
              strategy: `page.getByRole('button', { name: '${roleName}' })`,
              playwrightCode: `await page.getByRole('button', { name: '${roleName}' }).click();`,
              resiliency: "Optimal",
              description: "Accessible ARIA role locator. Highly resilient to structural DOM changes."
            });
          } else if (cleanName.includes("input") || cleanName.includes("field") || cleanName.includes("user") || cleanName.includes("pass")) {
            const labelName = loc.name.replace(/(input|field|box)/gi, "").trim() || "Input";
            suggestions.push({
              type: "role",
              strategy: `page.getByRole('textbox', { name: /${labelName}/i })`,
              playwrightCode: `await page.getByRole('textbox', { name: /${labelName}/i }).fill('sample text');`,
              resiliency: "Optimal",
              description: "Accessible textbox role locator matching visible label or placeholder."
            });
          }

          // 2. Test ID Locator
          const kebabName = loc.name.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
          suggestions.push({
            type: "testid",
            strategy: `page.getByTestId('${kebabName}')`,
            playwrightCode: `await page.getByTestId('${kebabName}').isVisible();`,
            resiliency: "Optimal",
            description: "Explicit QA data-testid locator. Immune to style & visual CSS refactoring."
          });

          // 3. Label / Text Locator
          const labelTitle = loc.name.replace(/([A-Z])/g, " $1").trim();
          suggestions.push({
            type: "label",
            strategy: `page.getByLabel('${labelTitle}')`,
            playwrightCode: `await page.getByLabel('${labelTitle}').click();`,
            resiliency: "Resilient",
            description: "Target element by its associated label text."
          });

          // 4. CSS Locator
          suggestions.push({
            type: "css",
            strategy: `page.locator('${currentSel}')`,
            playwrightCode: `await page.locator('${currentSel}').click();`,
            resiliency: currentSel.startsWith("#") || currentSel.includes("data-") ? "Resilient" : "Brittle",
            description: "Standard CSS selector."
          });

          // 5. XPath Locator
          suggestions.push({
            type: "xpath",
            strategy: `page.locator('xpath=//${loc.selector.includes("#") ? "*[@id='" + loc.selector.replace("#", "") + "']" : "input"}')`,
            playwrightCode: `await page.locator('xpath=//${loc.selector.includes("#") ? "*[@id='" + loc.selector.replace("#", "") + "']" : "input"}').click();`,
            resiliency: "Brittle",
            description: "XPath query selector."
          });

          list.push({
            id,
            elementName: loc.name,
            pageName: po.pageName,
            description: po.description,
            currentSelector: currentSel,
            suggestedLocators: suggestions,
            verificationStatus: "unverified",
            matchedCount: 0
          });
        });
      });
    }

    return list;
  }, [pageObjectsMap, customLocatorOverrides]);

  // Set default selected element if none
  React.useEffect(() => {
    if (!selectedElementId && uiElementsList.length > 0) {
      setSelectedElementId(uiElementsList[0].id);
      setTestLocatorInput(uiElementsList[0].currentSelector);
    }
  }, [uiElementsList, selectedElementId]);

  // Current active UI element object
  const activeElement = useMemo(() => {
    return uiElementsList.find((e) => e.id === selectedElementId) || uiElementsList[0];
  }, [uiElementsList, selectedElementId]);

  // Test locator against simulator HTML
  const locatorValidation = useMemo(() => {
    if (!testLocatorInput) return { count: 0, status: "not_found", error: null };

    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(customHtml, "text/html");

      let cssSelector = testLocatorInput.trim();
      // Clean playwright page.locator('...') wrapper if user pasted full code
      if (cssSelector.includes("page.locator(")) {
        const match = cssSelector.match(/page\.locator\(['"]([^'"]+)['"]\)/);
        if (match) cssSelector = match[1];
      } else if (cssSelector.includes("getByTestId(")) {
        const match = cssSelector.match(/getByTestId\(['"]([^'"]+)['"]\)/);
        if (match) cssSelector = `[data-testid="${match[1]}"]`;
      } else if (cssSelector.includes("getByRole(")) {
        // Approximate role to button/input tag
        if (cssSelector.includes("'button'")) cssSelector = "button";
        else if (cssSelector.includes("'textbox'")) cssSelector = "input";
      }

      // Execute querySelectorAll
      const nodes = doc.querySelectorAll(cssSelector);
      const count = nodes.length;

      let status: "verified" | "multiple" | "not_found" = "not_found";
      if (count === 1) status = "verified";
      else if (count > 1) status = "multiple";

      return { count, status, error: null };
    } catch (err: any) {
      return { count: 0, status: "not_found" as const, error: err.message };
    }
  }, [testLocatorInput, customHtml]);

  // Filtered UI elements list
  const filteredElements = useMemo(() => {
    return uiElementsList.filter((item) => {
      const matchesSearch =
        item.elementName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.currentSelector.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.pageName.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesPage = selectedPageFilter === "all" || item.pageName === selectedPageFilter;
      return matchesSearch && matchesPage;
    });
  }, [uiElementsList, searchTerm, selectedPageFilter]);

  // Handle template switch
  const handleTemplateChange = (key: string) => {
    setSelectedTemplateKey(key);
    if (DOM_TEMPLATES[key]) {
      setCustomHtml(DOM_TEMPLATES[key].html);
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(text);
    setTimeout(() => setCopiedText(null), 1500);
  };

  // Commit updated locator to Workspace Page Object files
  const handleCommitLocatorToWorkspace = () => {
    if (!activeElement || !testLocatorInput) return;

    const newSel = testLocatorInput.trim();

    // Update local state override
    setCustomLocatorOverrides((prev) => ({
      ...prev,
      [activeElement.id]: newSel
    }));

    // Find and update the Page Object file in workspaceFiles
    const pageName = activeElement.pageName;
    const pageFileName = `${pageName}.ts`;

    setWorkspaceFiles((prevFiles) => {
      return prevFiles.map((file) => {
        if (file.path.endsWith(pageFileName) || file.path.includes(pageName)) {
          let updatedContent = file.content;
          // Replace property assignment like `readonly usernameInput = page.locator('...');`
          const regex = new RegExp(`(readonly\\s+${activeElement.elementName}\\s*=\\s*this\\.page\\.locator\\(['"])([^'"]+)(['"]\\))`, "g");
          if (regex.test(updatedContent)) {
            updatedContent = updatedContent.replace(regex, `$1${newSel}$3`);
          } else {
            // Fallback general replacement
            updatedContent = updatedContent.replace(activeElement.currentSelector, newSel);
          }
          return { ...file, content: updatedContent };
        }
        return file;
      });
    });

    setCommitSuccessMsg(`Successfully updated locator for "${activeElement.elementName}" to "${newSel}" in ${pageName}.ts!`);
    setTimeout(() => setCommitSuccessMsg(null), 4000);
  };

  const pagesList = Array.from(new Set(uiElementsList.map((e) => e.pageName)));

  return (
    <div className="p-6 space-y-6 flex-1 overflow-auto animate-fade-in font-sans" id="dom-selector-inspector">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div className="space-y-1">
          <h4 className="text-sm font-bold text-white flex items-center gap-2">
            <Crosshair className="w-4 h-4 text-indigo-400" />
            <span>DOM Selector Inspector & Verification Tool</span>
          </h4>
          <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
            Audit and verify suggested Playwright DOM selectors against real web page elements before committing them to your Page Object codebase.
          </p>
        </div>
      </div>

      {/* Main Grid: 2 Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Scanned UI Elements List (5 cols) */}
        <div className="lg:col-span-5 bg-[#111418] border border-slate-800 rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h5 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-indigo-400" />
              <span>Scanned UI Elements ({filteredElements.length})</span>
            </h5>
            <span className="text-[10px] font-mono bg-bg-dark border border-slate-800 text-slate-400 px-2 py-0.5 rounded">
              POM Selectors
            </span>
          </div>

          {/* Search & Filter Bar */}
          <div className="space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search element name or locator..."
                className="w-full bg-bg-dark border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 outline-none focus:border-indigo-500/50"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedPageFilter("all")}
                className={`px-2.5 py-1 rounded text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                  selectedPageFilter === "all"
                    ? "bg-indigo-600 text-white"
                    : "bg-bg-dark text-slate-400 hover:text-slate-200 border border-slate-800"
                }`}
              >
                All Pages
              </button>
              {pagesList.map((page) => (
                <button
                  key={page}
                  type="button"
                  onClick={() => setSelectedPageFilter(page)}
                  className={`px-2.5 py-1 rounded text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                    selectedPageFilter === page
                      ? "bg-indigo-600 text-white"
                      : "bg-bg-dark text-slate-400 hover:text-slate-200 border border-slate-800"
                  }`}
                >
                  {page}
                </button>
              ))}
            </div>
          </div>

          {/* Elements List */}
          <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
            {filteredElements.map((elem) => {
              const isSelected = elem.id === selectedElementId;
              return (
                <div
                  key={elem.id}
                  onClick={() => {
                    setSelectedElementId(elem.id);
                    setTestLocatorInput(elem.currentSelector);
                  }}
                  className={`p-3 rounded-lg border transition-all cursor-pointer text-xs space-y-1.5 ${
                    isSelected
                      ? "bg-indigo-500/10 border-indigo-500/50 text-indigo-300 shadow-sm"
                      : "bg-bg-dark/60 border-slate-800/80 hover:border-slate-700 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-200 font-mono text-xs">{elem.elementName}</span>
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-panel-dark text-indigo-400 border border-slate-800">
                      {elem.pageName}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-slate-400 truncate max-w-[200px]">{elem.currentSelector}</span>
                    <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-400 font-bold border border-emerald-500/20">
                      Suggested: {elem.suggestedLocators[0]?.type || "role"}
                    </span>
                  </div>
                </div>
              );
            })}

            {filteredElements.length === 0 && (
              <div className="p-6 text-center text-xs text-slate-500 border border-slate-800 rounded-lg">
                No matching elements found.
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Inspector Detail & Live Verification Simulator (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {activeElement ? (
            <>
              {/* Element Info & Suggested Locators Card */}
              <div className="bg-[#111418] border border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <span className="text-[10px] font-mono text-indigo-400 font-bold uppercase tracking-wider block">
                      {activeElement.pageName} Class Property
                    </span>
                    <h5 className="text-base font-extrabold text-white font-mono mt-0.5">{activeElement.elementName}</h5>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 text-xs font-bold font-mono self-start sm:self-auto">
                    Current: {activeElement.currentSelector}
                  </span>
                </div>

                {/* Suggested Locators Accordion / List */}
                <div className="space-y-2.5">
                  <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>Suggested Playwright Locators Strategy</span>
                  </span>

                  <div className="space-y-2">
                    {activeElement.suggestedLocators.map((loc, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-lg border border-slate-800 bg-bg-dark/80 space-y-2 hover:border-indigo-500/30 transition-all"
                      >
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase font-mono bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                              {loc.type}
                            </span>
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.2 rounded font-mono ${
                                loc.resiliency === "Optimal"
                                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                  : loc.resiliency === "Resilient"
                                  ? "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                                  : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                              }`}
                            >
                              {loc.resiliency}
                            </span>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setTestLocatorInput(loc.strategy)}
                              className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-bold rounded flex items-center gap-1 transition-all cursor-pointer"
                            >
                              <MousePointer className="w-3 h-3" />
                              <span>Test in Simulator</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopy(loc.playwrightCode)}
                              className="p-1 hover:bg-slate-800 text-slate-400 hover:text-slate-200 rounded cursor-pointer"
                              title="Copy code"
                            >
                              {copiedText === loc.playwrightCode ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="font-mono text-xs text-indigo-300 bg-[#090a0c] p-2 rounded border border-slate-800/80 overflow-x-auto">
                          {loc.strategy}
                        </div>
                        <p className="text-[10px] text-slate-400 leading-normal">{loc.description}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Tester & Verification Controls */}
                <div className="space-y-3 pt-3 border-t border-slate-800">
                  <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block">
                    Locator Verification Testing Studio
                  </span>

                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={testLocatorInput}
                        onChange={(e) => setTestLocatorInput(e.target.value)}
                        placeholder="e.g. #username or page.getByTestId('login-btn')"
                        className="flex-1 bg-bg-dark border border-slate-800 rounded-lg px-3.5 py-2 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/50"
                      />
                      <button
                        type="button"
                        onClick={handleCommitLocatorToWorkspace}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 transition-all shadow-sm cursor-pointer shrink-0"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Commit Selector</span>
                      </button>
                    </div>

                    {/* Verification Result Badge */}
                    <div className="flex items-center justify-between p-2.5 rounded-lg bg-bg-dark border border-slate-800 text-xs">
                      <span className="text-slate-400 font-medium">Simulator DOM Match Result:</span>
                      {locatorValidation.status === "verified" ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold text-[11px] border border-emerald-500/30 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          <span>1 Match — Unique & Validated</span>
                        </span>
                      ) : locatorValidation.status === "multiple" ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold text-[11px] border border-amber-500/30 flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                          <span>{locatorValidation.count} Matches — Ambiguous Selector</span>
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-bold text-[11px] border border-rose-500/30 flex items-center gap-1">
                          <XCircle className="w-3.5 h-3.5 text-rose-400" />
                          <span>0 Matches — Selector Not Found</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {commitSuccessMsg && (
                    <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{commitSuccessMsg}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Target Web App Simulated DOM Previewer */}
              <div className="bg-[#111418] border border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div className="space-y-0.5">
                    <h5 className="text-xs font-bold text-white flex items-center gap-2">
                      <Globe className="w-4 h-4 text-indigo-400" />
                      <span>Target Web App DOM Simulator</span>
                    </h5>
                    <p className="text-[11px] text-slate-400">
                      Visualizes element matching against your application's HTML template structure.
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {Object.keys(DOM_TEMPLATES).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleTemplateChange(key)}
                        className={`px-2.5 py-1 rounded text-[10px] font-bold transition-all cursor-pointer ${
                          selectedTemplateKey === key
                            ? "bg-indigo-600 text-white"
                            : "bg-bg-dark text-slate-400 hover:text-slate-200 border border-slate-800"
                        }`}
                      >
                        {DOM_TEMPLATES[key].label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* HTML DOM Code Editor & Live Preview */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                    <span>DOM Snippet Editor</span>
                    <span className="text-indigo-400 font-bold">
                      Highlight Target: {testLocatorInput || "none"}
                    </span>
                  </div>

                  <textarea
                    value={customHtml}
                    onChange={(e) => setCustomHtml(e.target.value)}
                    rows={8}
                    className="w-full bg-[#090a0c] border border-slate-800 rounded-lg p-3 text-xs text-slate-300 font-mono outline-none focus:border-indigo-500/50 leading-relaxed"
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="p-12 text-center text-slate-500 border border-slate-800 bg-[#111418] rounded-xl space-y-2">
              <Target className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-xs">Select a UI Element from the list to view suggested DOM locators and test them against your web app.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
