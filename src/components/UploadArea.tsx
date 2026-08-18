import React, { useState, useRef } from "react";
import { Upload, FileText, Clipboard, Trash2, HelpCircle, Check, AlertCircle } from "lucide-react";
import { parseFileToText } from "../utils/fileParsers";
import { RequirementSource } from "../types";

interface UploadAreaProps {
  onSourcesChange: (sources: RequirementSource[]) => void;
  sources: RequirementSource[];
  manualText: string;
  onManualTextChange: (text: string) => void;
}

export default function UploadArea({
  onSourcesChange,
  sources,
  manualText,
  onManualTextChange,
}: UploadAreaProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const processFiles = async (files: FileList) => {
    setIsParsing(true);
    setErrorMsg(null);
    const newSources: RequirementSource[] = [...sources];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const text = await parseFileToText(file);
        
        // Check if duplicate file name already uploaded
        if (newSources.some((s) => s.name === file.name)) {
          continue; // skip duplicate names
        }

        newSources.push({
          id: Math.random().toString(36).substring(2, 9),
          name: file.name,
          size: file.size,
          type: file.name.split(".").pop()?.toLowerCase() || "unknown",
          rawText: text,
          parsedAt: new Date().toLocaleTimeString(),
        });
      } catch (err: any) {
        setErrorMsg(err.message || "Failed to parse one of the uploaded files.");
      }
    }

    onSourcesChange(newSources);
    setIsParsing(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await processFiles(e.dataTransfer.files);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await processFiles(e.target.files);
    }
  };

  const removeSource = (id: string) => {
    onSourcesChange(sources.filter((s) => s.id !== id));
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  return (
    <div className="space-y-6" id="upload-section">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* File Drag and Drop Box */}
        <div className="flex flex-col h-full">
          <label className="text-sm font-medium text-slate-400 mb-2 block">
            Requirements Documents (Excel, Word, PowerPoint, or Text)
          </label>
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`flex-1 flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all min-h-[220px] ${
              isDragging
                ? "border-indigo-500 bg-indigo-500/10"
                : "border-slate-800 bg-bar-dark hover:bg-panel-dark hover:border-slate-700"
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              multiple
              accept=".xlsx,.xls,.docx,.pptx,.txt,.csv"
              className="hidden"
            />
            {isParsing ? (
              <div className="space-y-3">
                <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-slate-300 font-medium">Extracting documents...</p>
              </div>
            ) : (
              <>
                <div className="w-12 h-12 rounded-lg bg-bar-dark flex items-center justify-center border border-slate-800 text-slate-400 mb-4 shadow-sm group-hover:text-indigo-400 transition-colors">
                  <Upload className="w-6 h-6 text-indigo-400" />
                </div>
                <h3 className="text-slate-200 font-semibold mb-1">
                  Drag and drop files here
                </h3>
                <p className="text-xs text-slate-400 max-w-sm mb-4 leading-relaxed">
                  Supports <strong className="text-slate-300">.xlsx, .xls (Excel)</strong>,{" "}
                  <strong className="text-slate-300">.docx (Word)</strong>,{" "}
                  <strong className="text-slate-300">.pptx (PPT)</strong>,{" "}
                  <strong className="text-slate-300">.txt, and .csv</strong> requirements docs.
                </p>
                <button
                  type="button"
                  className="px-4 py-2 text-xs font-semibold text-indigo-400 border border-indigo-500/30 rounded-lg bg-indigo-500/5 hover:bg-indigo-500/10 transition-colors cursor-pointer"
                >
                  Choose files
                </button>
              </>
            )}
          </div>
        </div>

        {/* Manual Paste Area */}
        <div className="flex flex-col h-full">
          <label className="text-sm font-medium text-slate-400 mb-2 flex items-center justify-between">
            <span>Direct Requirement Editor</span>
            <span className="text-xs text-slate-500 flex items-center gap-1 font-normal">
              <Clipboard className="w-3 h-3 text-indigo-400" /> Paste or edit directly
            </span>
          </label>
          <div className="flex-1 bg-bar-dark border border-slate-800 rounded-xl p-4 flex flex-col min-h-[220px]">
            <textarea
              value={manualText}
              onChange={(e) => onManualTextChange(e.target.value)}
              placeholder={`Example requirements:
1. When user navigates to "/login"
2. User enters valid credentials: "admin" / "password"
3. Click login button
4. Verify user redirects to "/dashboard" with a Welcome greeting

Alternatively, enter Gherkin features:
Scenario: Successful Order Placement
  Given the shopper is on the Product Details page
  When they click "Add to Cart"
  And they complete checkout
  Then the Order Confirmation page should show "Thank you for your purchase!"`}
              className="w-full flex-1 bg-transparent border-0 outline-none resize-none text-sm text-slate-200 placeholder-slate-500 font-mono focus:ring-0 leading-relaxed min-h-[160px]"
            />
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-3 bg-rose-500/10 border border-rose-500/30 rounded-lg p-4 text-rose-300 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-400" />
          <p>{errorMsg}</p>
        </div>
      )}

      {/* Uploaded File List */}
      {sources.length > 0 && (
        <div className="space-y-3 bg-panel-dark border border-slate-800 rounded-xl p-5">
          <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
            <span>Extracted Requirement Sources ({sources.length})</span>
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500 animate-pulse" />
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {sources.map((src) => (
              <div
                key={src.id}
                className="flex items-center justify-between p-3.5 rounded-lg border border-slate-800 bg-[#161a1f] hover:border-slate-750 transition-colors"
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-md border border-indigo-500/20">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="overflow-hidden">
                    <p className="text-xs font-medium text-slate-200 truncate" title={src.name}>
                      {src.name}
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5 flex items-center gap-2">
                      <span>{formatSize(src.size)}</span>
                      <span>•</span>
                      <span className="text-indigo-400 flex items-center gap-0.5 font-mono">
                        <Check className="w-2.5 h-2.5" /> Parsed {src.parsedAt}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeSource(src.id)}
                  className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-md transition-all ml-2 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
