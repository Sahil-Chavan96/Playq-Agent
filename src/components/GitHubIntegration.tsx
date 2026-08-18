import React, { useState, useEffect } from "react";
import {
  GitBranch,
  GitMerge,
  GitPullRequest,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Copy,
  Check,
  Building2,
  User,
  Lock,
  Globe,
  Plus,
  Search,
  RefreshCw,
  FolderGit2,
  ShieldCheck,
  Key,
  Terminal,
  Sparkles,
  ArrowRight,
  Info,
  LogOut
} from "lucide-react";
import { GeneratedFile, GitConfig } from "../types";

interface GitHubIntegrationProps {
  files: GeneratedFile[];
  initialGitConfig: GitConfig;
  onGitConfigChange: (config: GitConfig) => void;
}

export interface GitHubUserProfile {
  login: string;
  name: string;
  avatarUrl: string;
  htmlUrl: string;
  publicRepos: number;
  privateRepos: number;
  email?: string;
  bio?: string;
}

export interface GitHubOrg {
  login: string;
  avatarUrl: string;
  description?: string;
}

export interface GitHubRepo {
  id: number;
  name: string;
  fullName: string;
  isPrivate: boolean;
  htmlUrl: string;
  cloneUrl: string;
  defaultBranch: string;
  description?: string;
  updatedAt?: string;
}

export default function GitHubIntegration({
  files,
  initialGitConfig,
  onGitConfigChange
}: GitHubIntegrationProps) {
  // Authentication State
  const [token, setToken] = useState<string>(initialGitConfig.token || "");
  const [verifyingToken, setVerifyingToken] = useState<boolean>(false);
  const [userProfile, setUserProfile] = useState<GitHubUserProfile | null>(null);
  const [orgsList, setOrgsList] = useState<GitHubOrg[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);

  // Target Repository Mode: 'create' | 'existing'
  const [targetMode, setTargetMode] = useState<"create" | "existing">("create");

  // Create Repo Form State
  const [selectedOwner, setSelectedOwner] = useState<string>("user"); // 'user' or org login
  const [newRepoName, setNewRepoName] = useState<string>("playwright-playq-tests");
  const [newRepoDesc, setNewRepoDesc] = useState<string>("Auto-generated Playwright Page Object Model test automation repository by PlayQ Agent");
  const [isPrivateRepo, setIsPrivateRepo] = useState<boolean>(true);
  const [creatingRepo, setCreatingRepo] = useState<boolean>(false);

  // Existing Repositories State
  const [userRepos, setUserRepos] = useState<GitHubRepo[]>([]);
  const [loadingRepos, setLoadingRepos] = useState<boolean>(false);
  const [repoSearch, setRepoSearch] = useState<string>("");
  const [selectedExistingRepo, setSelectedExistingRepo] = useState<GitHubRepo | null>(null);
  const [customRepoUrl, setCustomRepoUrl] = useState<string>(initialGitConfig.repoUrl || "");

  // Branch & Push Options
  const [branch, setBranch] = useState<string>(initialGitConfig.branch || "main");
  const [commitMessage, setCommitMessage] = useState<string>("feat: add auto-generated Playwright POM repository by PlayQ Agent");
  const [includeWorkflow, setIncludeWorkflow] = useState<boolean>(true);

  // Live Push Execution State
  const [pushing, setPushing] = useState<boolean>(false);
  const [pushLogs, setPushLogs] = useState<string[]>([]);
  const [pushSuccess, setPushSuccess] = useState<{
    repoUrl: string;
    branch: string;
    cloneUrl: string;
    fullName: string;
  } | null>(null);
  const [pushError, setPushError] = useState<string | null>(null);

  // UI helpers
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // Auto-verify if token is pre-saved in state
  useEffect(() => {
    if (initialGitConfig.token && !userProfile && !verifyingToken) {
      handleVerifyToken(initialGitConfig.token);
    }
  }, []);

  // Verify GitHub Token via Server Endpoint
  const handleVerifyToken = async (tokenToVerify?: string) => {
    const activeToken = tokenToVerify || token;
    if (!activeToken.trim()) {
      setAuthError("Please enter a GitHub Personal Access Token.");
      return;
    }

    setVerifyingToken(true);
    setAuthError(null);

    try {
      const res = await fetch("/api/github/user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: activeToken.trim() })
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || "GitHub authentication failed.");
      }

      setUserProfile(data.user);
      setOrgsList(data.orgs || []);
      setAuthError(null);

      // Save token in parent config
      onGitConfigChange({
        ...initialGitConfig,
        token: activeToken.trim()
      });

      // Fetch user's existing repositories
      fetchRepositories(activeToken.trim(), "user");
    } catch (err: any) {
      setUserProfile(null);
      setAuthError(err.message || "Failed to authenticate with GitHub.");
    } finally {
      setVerifyingToken(false);
    }
  };

  // Fetch Repositories for User or Org
  const fetchRepositories = async (activeToken: string, ownerType: string, ownerName?: string) => {
    setLoadingRepos(true);
    try {
      const res = await fetch("/api/github/repos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: activeToken,
          ownerType: ownerType === "user" ? "user" : "org",
          ownerName: ownerType !== "user" ? ownerType : undefined
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setUserRepos(data.repos || []);
      }
    } catch (err: any) {
      console.warn("Failed to fetch user repositories:", err);
    } finally {
      setLoadingRepos(false);
    }
  };

  // Handle Owner Selection Switch (User vs Org)
  const handleOwnerChange = (newOwner: string) => {
    setSelectedOwner(newOwner);
    if (token) {
      fetchRepositories(token, newOwner);
    }
  };

  // Handle Create New Repository on GitHub directly
  const handleCreateRepo = async (): Promise<GitHubRepo | null> => {
    if (!token) {
      setAuthError("Authentication required.");
      return null;
    }

    if (!newRepoName.trim()) {
      setPushError("Please enter a valid repository name.");
      return null;
    }

    setCreatingRepo(true);
    setPushError(null);

    try {
      const res = await fetch("/api/github/create-repo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          name: newRepoName,
          description: newRepoDesc,
          isPrivate: isPrivateRepo,
          ownerType: selectedOwner === "user" ? "user" : "org",
          orgName: selectedOwner !== "user" ? selectedOwner : undefined
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to create GitHub repository.");
      }

      const createdRepo: GitHubRepo = data.repo;
      setCustomRepoUrl(createdRepo.htmlUrl);
      setSelectedExistingRepo(createdRepo);

      return createdRepo;
    } catch (err: any) {
      setPushError(err.message || "Failed to create repository on GitHub.");
      return null;
    } finally {
      setCreatingRepo(false);
    }
  };

  // Execute Remote Push Pipeline
  const handlePushToGitHub = async () => {
    if (!token) {
      setPushError("Please authenticate with GitHub first.");
      return;
    }

    setPushing(true);
    setPushError(null);
    setPushSuccess(null);
    setPushLogs(["[1/5] Initializing GitHub Remote Push Sequence..."]);

    try {
      let targetRepoUrl = customRepoUrl;
      let repoFullName = "";

      // Step A: If mode is 'create', create the repository first on GitHub
      if (targetMode === "create") {
        setPushLogs((prev) => [...prev, `[2/5] Creating remote repository "${newRepoName}" on GitHub...`]);
        const created = await handleCreateRepo();
        if (!created) {
          throw new Error("Repository creation step failed. Check repository name or token permissions.");
        }
        targetRepoUrl = created.htmlUrl;
        repoFullName = created.fullName;
      } else if (selectedExistingRepo) {
        targetRepoUrl = selectedExistingRepo.htmlUrl;
        repoFullName = selectedExistingRepo.fullName;
      } else if (!targetRepoUrl) {
        throw new Error("Target repository URL or repository selection is required.");
      }

      setPushLogs((prev) => [...prev, `[3/5] Target repository resolved: ${targetRepoUrl}`]);

      if (includeWorkflow) {
        setPushLogs((prev) => [...prev, `[4/5] Injecting GitHub Actions CI/CD Workflow (.github/workflows/playwright.yml)...`]);
      } else {
        setPushLogs((prev) => [...prev, `[4/5] Staging ${files.length} Playwright POM files...`]);
      }

      // Step B: Send files & push via server git pipeline
      const pushRes = await fetch("/api/github/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          files,
          repoUrl: targetRepoUrl,
          branch,
          token,
          commitMessage,
          createWorkflow: includeWorkflow
        })
      });

      const pushData = await pushRes.json();

      if (!pushRes.ok || !pushData.success) {
        throw new Error(pushData.error || pushData.stderr || "Git push to GitHub failed.");
      }

      setPushLogs((prev) => [...prev, `[5/5] Push succeeded! Remote HEAD updated to branch '${branch}'.`]);

      const cloneUrl = targetRepoUrl.endsWith(".git") ? targetRepoUrl : `${targetRepoUrl}.git`;
      
      setPushSuccess({
        repoUrl: targetRepoUrl,
        branch,
        cloneUrl,
        fullName: repoFullName || targetRepoUrl.replace("https://github.com/", "")
      });

    } catch (err: any) {
      setPushError(err.message || "Failed to push repository to GitHub.");
      setPushLogs((prev) => [...prev, `[ERROR] ${err.message}`]);
    } finally {
      setPushing(false);
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(text);
    setTimeout(() => setCopiedText(null), 1500);
  };

  const filteredRepos = userRepos.filter((r) =>
    r.name.toLowerCase().includes(repoSearch.toLowerCase()) ||
    r.fullName.toLowerCase().includes(repoSearch.toLowerCase())
  );

  return (
    <div className="p-6 space-y-6 flex-1 overflow-auto animate-fade-in font-sans" id="github-integration-root">
      {/* Top Banner Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div className="space-y-1">
          <h4 className="text-sm font-bold text-white flex items-center gap-2">
            <FolderGit2 className="w-4 h-4 text-indigo-400" />
            <span>GitHub Integration & Direct Repository Sync</span>
          </h4>
          <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
            Authenticate with your personal GitHub account or organization to create and push your Playwright Page Object Model repository with optional CI/CD GitHub Actions workflows.
          </p>
        </div>

        {userProfile && (
          <div className="flex items-center gap-3 bg-bg-dark border border-slate-800 p-2 px-3 rounded-xl">
            <img
              src={userProfile.avatarUrl}
              alt={userProfile.login}
              className="w-8 h-8 rounded-full border border-indigo-500/30"
            />
            <div className="text-left">
              <span className="text-xs font-bold text-slate-200 block font-mono">@{userProfile.login}</span>
              <span className="text-[10px] text-slate-400 block">{userProfile.name}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setUserProfile(null);
                setToken("");
                onGitConfigChange({ ...initialGitConfig, token: "" });
              }}
              className="p-1.5 hover:bg-slate-800 text-slate-500 hover:text-rose-400 rounded-lg transition-colors ml-2 cursor-pointer"
              title="Sign Out of GitHub"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Main Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Authentication & Target Repository Setup (7 Cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* STEP 1: GitHub Authentication Card */}
          <div className="bg-[#111418] border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-indigo-400" />
                <h5 className="text-xs font-bold text-white uppercase tracking-wider">
                  Step 1: GitHub Account Authentication
                </h5>
              </div>

              {userProfile ? (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[10px] font-bold border border-emerald-500/20 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Authenticated</span>
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 text-[10px] font-bold border border-amber-500/20">
                  Connection Required
                </span>
              )}
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 flex items-center justify-between">
                  <span>GitHub Personal Access Token (PAT)</span>
                  <a
                    href="https://github.com/settings/tokens/new?scopes=repo,workflow&description=PlayQ%20Automation%20Agent"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[10px] text-indigo-400 hover:underline flex items-center gap-1"
                  >
                    <span>Generate Token on GitHub</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Key className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                    <input
                      type="password"
                      value={token}
                      onChange={(e) => setToken(e.target.value)}
                      placeholder="ghp_xxxxxxxxxxxxxxxxxxxxxx or github_pat_..."
                      className="w-full bg-bg-dark border border-slate-800 rounded-lg pl-8 pr-3 py-2 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/50"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={verifyingToken || !token.trim()}
                    onClick={() => handleVerifyToken()}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-900/50 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
                  >
                    {verifyingToken ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Verifying...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{userProfile ? "Re-verify" : "Authenticate"}</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-[10px] text-slate-500">
                  Required scopes: <code className="text-indigo-300">repo</code> (Full control of private repositories) and optional <code className="text-indigo-300">workflow</code> for Actions.
                </p>
              </div>

              {authError && (
                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{authError}</span>
                </div>
              )}

              {userProfile && (
                <div className="p-3 rounded-lg bg-bg-dark border border-slate-800/80 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Account Type</span>
                    <span className="font-bold text-slate-200 font-mono">Personal Account</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Public Repositories</span>
                    <span className="font-bold text-indigo-400 font-mono">{userProfile.publicRepos}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Organizations</span>
                    <span className="font-bold text-slate-200 font-mono">{orgsList.length} Org(s)</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* STEP 2: Target Repository Setup */}
          <div className="bg-[#111418] border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <FolderGit2 className="w-4 h-4 text-indigo-400" />
                <h5 className="text-xs font-bold text-white uppercase tracking-wider">
                  Step 2: Choose Repository Target
                </h5>
              </div>

              {/* Mode Switcher Buttons */}
              <div className="flex items-center bg-bg-dark border border-slate-800 rounded-lg p-0.5">
                <button
                  type="button"
                  onClick={() => setTargetMode("create")}
                  className={`px-3 py-1 rounded text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                    targetMode === "create"
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Plus className="w-3 h-3" />
                  <span>Create New Repo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTargetMode("existing")}
                  className={`px-3 py-1 rounded text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                    targetMode === "existing"
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Search className="w-3 h-3" />
                  <span>Select Existing Repo</span>
                </button>
              </div>
            </div>

            {/* CREATE NEW REPO MODE */}
            {targetMode === "create" && (
              <div className="space-y-4">
                {/* Owner Account / Org Selector */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">Repository Owner</label>
                  <select
                    value={selectedOwner}
                    onChange={(e) => handleOwnerChange(e.target.value)}
                    className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/50 cursor-pointer"
                  >
                    <option value="user">
                      Personal Account ({userProfile ? `@${userProfile.login}` : "Authenticated User"})
                    </option>
                    {orgsList.map((org) => (
                      <option key={org.login} value={org.login}>
                        Organization: {org.login}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Repo Name & Visibility */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">New Repository Name</label>
                    <input
                      type="text"
                      value={newRepoName}
                      onChange={(e) => setNewRepoName(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, "-"))}
                      placeholder="e.g. playwright-tests-suite"
                      className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3.5 py-2 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/50"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">Visibility</label>
                    <button
                      type="button"
                      onClick={() => setIsPrivateRepo(!isPrivateRepo)}
                      className={`w-full py-2 px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        isPrivateRepo
                          ? "bg-amber-500/10 border-amber-500/30 text-amber-300"
                          : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                      }`}
                    >
                      {isPrivateRepo ? (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          <span>Private Repo</span>
                        </>
                      ) : (
                        <>
                          <Globe className="w-3.5 h-3.5" />
                          <span>Public Repo</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Description */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">Description</label>
                  <input
                    type="text"
                    value={newRepoDesc}
                    onChange={(e) => setNewRepoDesc(e.target.value)}
                    placeholder="Brief description of the repository..."
                    className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3.5 py-2 text-xs text-slate-300 outline-none focus:border-indigo-500/50"
                  />
                </div>
              </div>
            )}

            {/* SELECT EXISTING REPO MODE */}
            {targetMode === "existing" && (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={repoSearch}
                    onChange={(e) => setRepoSearch(e.target.value)}
                    placeholder="Search existing repositories..."
                    className="w-full bg-bg-dark border border-slate-800 rounded-lg pl-8 pr-3 py-2 text-xs text-slate-200 outline-none focus:border-indigo-500/50"
                  />
                </div>

                {/* List of Repos */}
                <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                  {loadingRepos ? (
                    <div className="p-6 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin text-indigo-400" />
                      <span>Fetching repositories from GitHub...</span>
                    </div>
                  ) : filteredRepos.length > 0 ? (
                    filteredRepos.map((repo) => {
                      const isSelected = selectedExistingRepo?.id === repo.id || customRepoUrl === repo.htmlUrl;
                      return (
                        <div
                          key={repo.id}
                          onClick={() => {
                            setSelectedExistingRepo(repo);
                            setCustomRepoUrl(repo.htmlUrl);
                          }}
                          className={`p-3 rounded-lg border transition-all cursor-pointer text-xs space-y-1 ${
                            isSelected
                              ? "bg-indigo-500/10 border-indigo-500/50 text-indigo-300"
                              : "bg-bg-dark/60 border-slate-800 hover:border-slate-700 text-slate-300"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold font-mono text-xs">{repo.fullName}</span>
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${
                                repo.isPrivate
                                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                                  : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                              }`}
                            >
                              {repo.isPrivate ? "Private" : "Public"}
                            </span>
                          </div>
                          {repo.description && (
                            <p className="text-[10px] text-slate-400 truncate">{repo.description}</p>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-4 text-center text-xs text-slate-500 border border-slate-800 rounded-lg">
                      No matching repositories found.
                    </div>
                  )}
                </div>

                <div className="space-y-1 pt-2 border-t border-slate-800">
                  <label className="text-[11px] font-bold text-slate-400">Or enter manual Repository URL</label>
                  <input
                    type="text"
                    value={customRepoUrl}
                    onChange={(e) => setCustomRepoUrl(e.target.value)}
                    placeholder="https://github.com/owner/repository-name.git"
                    className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3.5 py-2 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/50"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Branch & Commit Settings + Push Execution (5 Cols) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#111418] border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
              <GitMerge className="w-4 h-4 text-indigo-400" />
              <h5 className="text-xs font-bold text-white uppercase tracking-wider">
                Step 3: Branch & Push Configuration
              </h5>
            </div>

            <div className="space-y-3.5">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">Target Remote Branch</label>
                <input
                  type="text"
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  placeholder="main"
                  className="w-full bg-bg-dark border border-slate-800 rounded-lg px-3.5 py-2 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/50"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">Commit Message</label>
                <textarea
                  value={commitMessage}
                  onChange={(e) => setCommitMessage(e.target.value)}
                  rows={2}
                  className="w-full bg-bg-dark border border-slate-800 rounded-lg p-2.5 text-xs text-slate-200 font-mono outline-none focus:border-indigo-500/50 leading-relaxed"
                />
              </div>

              {/* GitHub Actions Toggle */}
              <div
                onClick={() => setIncludeWorkflow(!includeWorkflow)}
                className={`p-3 rounded-lg border cursor-pointer transition-all flex items-center justify-between ${
                  includeWorkflow
                    ? "bg-indigo-500/10 border-indigo-500/40 text-indigo-300"
                    : "bg-bg-dark border-slate-800 text-slate-400"
                }`}
              >
                <div className="space-y-0.5">
                  <span className="text-xs font-bold block flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>Include GitHub Actions CI/CD</span>
                  </span>
                  <span className="text-[10px] text-slate-400 block">
                    Automatically injects <code className="text-indigo-300">.github/workflows/playwright.yml</code> for continuous testing.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={includeWorkflow}
                  onChange={() => {}}
                  className="w-4 h-4 accent-indigo-600 rounded cursor-pointer"
                />
              </div>

              {/* Push Trigger Button */}
              <button
                type="button"
                disabled={pushing || !token}
                onClick={handlePushToGitHub}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-900/40 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-indigo-600/20"
              >
                {pushing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-white" />
                    <span>Executing Push to GitHub...</span>
                  </>
                ) : (
                  <>
                    <GitPullRequest className="w-4 h-4" />
                    <span>Push Repository to GitHub</span>
                  </>
                )}
              </button>

              {/* Error Alert */}
              {pushError && (
                <div className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <span className="font-bold block">Push Operation Error</span>
                    <p className="text-[11px] leading-relaxed">{pushError}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Success Card / Live Logs */}
          {pushSuccess ? (
            <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-5 space-y-4 animate-fade-in">
              <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                <CheckCircle2 className="w-5 h-5" />
                <span>Repository Successfully Pushed to GitHub!</span>
              </div>

              <div className="space-y-2 text-xs text-slate-300">
                <div className="p-3 bg-[#090a0c] rounded-lg border border-slate-800 space-y-1 font-mono text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Repository:</span>
                    <span className="text-emerald-400 font-bold">{pushSuccess.fullName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Branch:</span>
                    <span className="text-indigo-300">{pushSuccess.branch}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Files Committed:</span>
                    <span className="text-slate-200">{files.length} files</span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2 pt-2">
                  <a
                    href={pushSuccess.repoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 transition-all text-center"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>View Repository on GitHub</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopy(`git clone ${pushSuccess.cloneUrl}`)}
                    className="py-2 px-3 bg-bg-dark border border-slate-800 hover:border-slate-700 text-slate-300 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedText === `git clone ${pushSuccess.cloneUrl}` ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>Copy Clone Command</span>
                  </button>
                </div>
              </div>
            </div>
          ) : pushLogs.length > 0 ? (
            <div className="bg-[#090a0c] border border-slate-800 rounded-xl p-4 space-y-2 font-mono text-[11px]">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2 text-slate-400">
                <span className="flex items-center gap-1.5 text-xs font-bold text-indigo-400">
                  <Terminal className="w-3.5 h-3.5" />
                  <span>Push Execution Terminal Logs</span>
                </span>
                {pushing && <RefreshCw className="w-3 h-3 animate-spin text-indigo-400" />}
              </div>
              <div className="space-y-1 max-h-[160px] overflow-y-auto leading-relaxed">
                {pushLogs.map((log, index) => (
                  <div
                    key={index}
                    className={
                      log.includes("[ERROR]")
                        ? "text-rose-400"
                        : log.includes("succeeded")
                        ? "text-emerald-400 font-bold"
                        : "text-slate-300"
                    }
                  >
                    {log}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
