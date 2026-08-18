import { useState } from "react";
import { Settings, Globe, Shield, Clock, Plus, Laptop, Layers, Code2, FileCode2 } from "lucide-react";
import { GenerationSettings } from "../types";

interface SystemInstructionsPanelProps {
  settings: GenerationSettings;
  onSettingsChange: (settings: GenerationSettings) => void;
  customDirectives: string;
  onCustomDirectivesChange: (directives: string) => void;
}

export default function SystemInstructionsPanel({
  settings,
  onSettingsChange,
  customDirectives,
  onCustomDirectivesChange,
}: SystemInstructionsPanelProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const updateSetting = <K extends keyof GenerationSettings>(
    key: K,
    value: GenerationSettings[K]
  ) => {
    onSettingsChange({
      ...settings,
      [key]: value,
    });
  };

  const toggleBrowser = (browser: "chromium" | "firefox" | "webkit") => {
    const current = [...settings.targetBrowsers];
    const index = current.indexOf(browser);
    if (index > -1) {
      if (current.length > 1) {
        current.splice(index, 1);
      }
    } else {
      current.push(browser);
    }
    updateSetting("targetBrowsers", current);
  };

  return (
    <div className="bg-panel-dark border border-slate-800 rounded-xl p-5 space-y-5" id="instructions-config">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
          <Settings className="w-4 h-4 text-indigo-400" />
          <span>Generator Configuration & Framework Paradigm</span>
        </h4>
        <button
          type="button"
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="text-xs text-slate-400 hover:text-indigo-400 font-medium transition-colors cursor-pointer"
        >
          {showAdvanced ? "Hide advanced settings" : "Show advanced settings"}
        </button>
      </div>

      {/* FRAMEWORK SELECTION OPTIONS */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-indigo-400" />
            <span>Test Framework Architecture & Style</span>
          </div>
          <span className="text-[10px] text-indigo-400 font-mono font-bold">Select Target Repo Design</span>
        </label>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Option 1: Standard POM */}
          <div
            onClick={() => updateSetting("framework", "standard")}
            className={`p-3.5 rounded-xl border cursor-pointer transition-all space-y-1.5 ${
              settings.framework === "standard"
                ? "bg-indigo-500/10 border-indigo-500/50 text-white ring-1 ring-indigo-500/20"
                : "bg-bg-dark/60 border-slate-800 text-slate-400 hover:border-slate-700"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold flex items-center gap-1.5 text-slate-200">
                <FileCode2 className="w-3.5 h-3.5 text-indigo-400" />
                <span>Standard POM</span>
              </span>
              {settings.framework === "standard" && (
                <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
              )}
            </div>
            <p className="text-[11px] text-slate-400 leading-normal">
              Pure Playwright Page Object Model with TypeScript classes in <code className="text-indigo-300">pages/</code> and spec tests in <code className="text-indigo-300">tests/</code>.
            </p>
          </div>

          {/* Option 2: PlayQ / PLA Q Framework */}
          <div
            onClick={() => updateSetting("framework", "playq")}
            className={`p-3.5 rounded-xl border cursor-pointer transition-all space-y-1.5 ${
              settings.framework === "playq"
                ? "bg-indigo-500/10 border-indigo-500/50 text-white ring-1 ring-indigo-500/20"
                : "bg-bg-dark/60 border-slate-800 text-slate-400 hover:border-slate-700"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold flex items-center gap-1.5 text-slate-200">
                <Code2 className="w-3.5 h-3.5 text-indigo-400" />
                <span>PlayQ / PLAQ Framework</span>
              </span>
              {settings.framework === "playq" && (
                <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
              )}
            </div>
            <p className="text-[11px] text-slate-400 leading-normal">
              Modular PlayQ framework with custom Page Object fixtures (<code className="text-indigo-300">test.extend</code>), page classes, and <code className="text-indigo-300">playq.config.ts</code>.
            </p>
          </div>

          {/* Option 3: Cucumber JS Playwright */}
          <div
            onClick={() => updateSetting("framework", "cucumber")}
            className={`p-3.5 rounded-xl border cursor-pointer transition-all space-y-1.5 ${
              settings.framework === "cucumber"
                ? "bg-indigo-500/10 border-indigo-500/50 text-white ring-1 ring-indigo-500/20"
                : "bg-bg-dark/60 border-slate-800 text-slate-400 hover:border-slate-700"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold flex items-center gap-1.5 text-slate-200">
                <Layers className="w-3.5 h-3.5 text-emerald-400" />
                <span>Cucumber JS Playwright</span>
              </span>
              {settings.framework === "cucumber" && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              )}
            </div>
            <p className="text-[11px] text-slate-400 leading-normal">
              BDD framework with <code className="text-emerald-300">.feature</code> files, step definitions in <code className="text-emerald-300">features/step_definitions/</code>, and Page Objects.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Base URL */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-slate-500" />
            <span>Target Application Base URL</span>
          </label>
          <input
            type="text"
            value={settings.baseUrl}
            onChange={(e) => updateSetting("baseUrl", e.target.value)}
            placeholder="e.g. https://shop.mycompany.com"
            className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/10 font-mono transition-colors"
          />
        </div>

        {/* Timeout */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            <span>Default Navigation/Element Timeout (ms)</span>
          </label>
          <input
            type="number"
            value={settings.defaultTimeout}
            onChange={(e) => updateSetting("defaultTimeout", parseInt(e.target.value) || 10000)}
            placeholder="e.g. 10000"
            className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/10 font-mono transition-colors"
          />
        </div>
      </div>

      {showAdvanced && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-slate-800/60 animate-fade-in">
          {/* Target Browsers */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
              <Laptop className="w-3.5 h-3.5 text-slate-500" />
              <span>Target Browsers</span>
            </label>
            <div className="flex gap-2">
              {["chromium", "firefox", "webkit"].map((browser) => {
                const isActive = settings.targetBrowsers.includes(browser as any);
                return (
                  <button
                    key={browser}
                    type="button"
                    onClick={() => toggleBrowser(browser as any)}
                    className={`flex-1 py-1.5 px-3 text-xs font-medium rounded-lg border capitalize transition-all cursor-pointer ${
                      isActive
                        ? "border-indigo-500/30 bg-indigo-500/5 text-indigo-400"
                        : "border-slate-800 bg-bg-dark/40 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    {browser}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Test Artifacts */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-slate-500" />
              <span>Test Artifacts Settings</span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg bg-bg-dark/40 border border-slate-800/60 hover:border-slate-700 transition-colors select-none">
                <input
                  type="checkbox"
                  checked={settings.generateScreenshots}
                  onChange={(e) => updateSetting("generateScreenshots", e.target.checked)}
                  className="rounded text-indigo-500 bg-bg-dark border-slate-800 focus:ring-indigo-500/30 w-3.5 h-3.5 cursor-pointer"
                />
                <span className="text-[11px] font-medium text-slate-300">Failure Screenshots</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg bg-bg-dark/40 border border-slate-800/60 hover:border-slate-700 transition-colors select-none">
                <input
                  type="checkbox"
                  checked={settings.generateTrace}
                  onChange={(e) => updateSetting("generateTrace", e.target.checked)}
                  className="rounded text-indigo-500 bg-bg-dark border-slate-800 focus:ring-indigo-500/30 w-3.5 h-3.5 cursor-pointer"
                />
                <span className="text-[11px] font-medium text-slate-300">Failure Traces</span>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Custom Agent Directives */}
      <div className="space-y-2 pt-1">
        <label className="text-xs font-semibold text-slate-400 flex items-center gap-1.5 justify-between">
          <div className="flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5 text-indigo-400" />
            <span>Custom Directives for Playwright & Page Objects</span>
          </div>
          <span className="text-[10px] text-slate-500 font-normal">Optional</span>
        </label>
        <textarea
          value={customDirectives}
          onChange={(e) => onCustomDirectivesChange(e.target.value)}
          placeholder="e.g. 'Use data-testid attribute selectors whenever possible', 'Map steps like navigate to LoginPage.navigate()', 'Include simulated API mock using page.route() in LoginPage to prevent external service calls.'"
          className="w-full bg-bg-dark border border-slate-800 rounded-lg p-3 text-xs text-slate-200 outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/10 placeholder-slate-600 font-sans leading-relaxed min-h-[70px] max-h-[140px]"
        />
      </div>
    </div>
  );
}
