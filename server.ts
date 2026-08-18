import express from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";
import { exec } from "child_process";
import fs from "fs";
import os from "os";

dotenv.config();

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Helper to call OpenAI, Anthropic, Bedrock, Azure AI Foundry, GCP Vertex AI, or Custom endpoint APIs
async function callExternalAiProvider(aiConfig: any, systemInstruction: string, prompt: string): Promise<string> {
  const { provider, apiKey, customEndpoint, modelName } = aiConfig;
  
  if (provider === "openai") {
    const url = customEndpoint || "https://api.openai.com/v1/chat/completions";
    const model = modelName || "gpt-4o";
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemInstruction },
          { role: "user", content: prompt }
        ],
        response_format: { type: "json_object" }
      })
    });
    
    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`OpenAI API returned status ${response.status}: ${errText}`);
    }
    
    const data: any = await response.json();
    return data.choices?.[0]?.message?.content || "";
  } else if (provider === "anthropic") {
    const url = customEndpoint || "https://api.anthropic.com/v1/messages";
    const model = modelName || "claude-3-5-sonnet-20241022";
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model,
        max_tokens: 4000,
        system: systemInstruction,
        messages: [
          { role: "user", content: prompt }
        ]
      })
    });
    
    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Anthropic API returned status ${response.status}: ${errText}`);
    }
    
    const data: any = await response.json();
    return data.content?.[0]?.text || "";
  } else if (provider === "bedrock") {
    const region = aiConfig.awsRegion || "us-east-1";
    const model = modelName || "anthropic.claude-3-5-sonnet-20241022-v2:0";
    const url = customEndpoint || `https://bedrock-runtime.${region}.amazonaws.com/model/${model}/invoke`;
    
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${aiConfig.awsAccessKeyId || apiKey}`
      },
      body: JSON.stringify({
        anthropic_version: "bedrock-2023-05-31",
        max_tokens: 4000,
        system: systemInstruction,
        messages: [{ role: "user", content: prompt }]
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Amazon Bedrock returned status ${response.status}: ${errText}`);
    }

    const data: any = await response.json();
    return data.content?.[0]?.text || JSON.stringify(data);
  } else if (provider === "azure_foundry") {
    const endpoint = aiConfig.azureEndpoint || customEndpoint;
    if (!endpoint) {
      throw new Error("Azure Endpoint URL is required for Azure AI Foundry provider.");
    }
    const deployment = aiConfig.azureDeploymentName || modelName || "gpt-4o";
    const apiVer = aiConfig.azureApiVersion || "2024-08-01-preview";
    const cleanEndpoint = endpoint.replace(/\/$/, "");
    const url = `${cleanEndpoint}/openai/deployments/${deployment}/chat/completions?api-version=${apiVer}`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": aiConfig.azureApiKey || apiKey
      },
      body: JSON.stringify({
        messages: [
          { role: "system", content: systemInstruction },
          { role: "user", content: prompt }
        ],
        response_format: { type: "json_object" }
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Azure AI Foundry returned status ${response.status}: ${errText}`);
    }

    const data: any = await response.json();
    return data.choices?.[0]?.message?.content || "";
  } else if (provider === "gcp_vertex") {
    const project = aiConfig.gcpProjectId;
    const location = aiConfig.gcpLocation || "us-central1";
    const model = modelName || "gemini-1.5-pro";
    const token = aiConfig.gcpAuthToken || apiKey;

    if (!project) {
      throw new Error("GCP Project ID is required for Vertex AI provider.");
    }

    const url = customEndpoint || `https://${location}-aiplatform.googleapis.com/v1/projects/${project}/locations/${location}/publishers/google/models/${model}:generateContent`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        systemInstruction: { parts: [{ text: systemInstruction }] },
        generationConfig: { responseMimeType: "application/json" }
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`GCP Vertex AI returned status ${response.status}: ${errText}`);
    }

    const data: any = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || JSON.stringify(data);
  } else if (provider === "custom") {
    if (!customEndpoint) {
      throw new Error("Custom Endpoint is required for 'custom' provider.");
    }
    const response = await fetch(customEndpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": apiKey ? `Bearer ${apiKey}` : ""
      },
      body: JSON.stringify({
        model: modelName || "custom-model",
        messages: [
          { role: "system", content: systemInstruction },
          { role: "user", content: prompt }
        ]
      })
    });
    
    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Custom API returned status ${response.status}: ${errText}`);
    }
    
    const data: any = await response.json();
    return data.choices?.[0]?.message?.content || data.text || JSON.stringify(data);
  }
  
  throw new Error(`Unsupported AI Provider: ${provider}`);
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware to support JSON payloads up to 10MB
  app.use(express.json({ limit: "10mb" }));

  // Health check endpoint
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Jira Story Connection Endpoint
  app.post("/api/jira/story", async (req, res) => {
    try {
      const { host, email, apiToken, storyId } = req.body;
      if (!host || !storyId) {
        return res.status(400).json({ error: "Jira Host and Story ID are required." });
      }
      
      const cleanHost = host.replace(/^(https?:\/\/)?/, "").replace(/\/$/, "");
      const jiraUrl = `https://${cleanHost}/rest/api/3/issue/${storyId}`;
      console.log(`Connecting to Jira Cloud: ${jiraUrl}`);
      
      const headers: Record<string, string> = {
        "Accept": "application/json"
      };
      if (email && apiToken) {
        headers["Authorization"] = `Basic ${Buffer.from(`${email}:${apiToken}`).toString("base64")}`;
      }
      
      const jiraRes = await fetch(jiraUrl, { headers });
      
      if (jiraRes.ok) {
        const data = await jiraRes.json();
        let description = "";
        if (data.fields?.description) {
          if (typeof data.fields.description === "string") {
            description = data.fields.description;
          } else if (data.fields.description.type === "doc") {
            const parseAdf = (node: any): string => {
              if (!node) return "";
              if (node.text) return node.text;
              if (node.content) return node.content.map(parseAdf).join("");
              if (node.type === "paragraph") return node.content ? node.content.map(parseAdf).join("") + "\n" : "";
              if (node.type === "bulletList") return node.content ? node.content.map(parseAdf).join("") : "";
              if (node.type === "listItem") return "• " + (node.content ? node.content.map(parseAdf).join("") : "") + "\n";
              return "";
            };
            description = parseAdf(data.fields.description);
          }
        }
        
        const summary = data.fields?.summary || `Jira Story ${storyId}`;
        const rawText = `JIRA STORY: ${storyId}\nSUMMARY: ${summary}\n\nDESCRIPTION:\n${description}`;
        
        res.json({
          success: true,
          rawText,
          summary,
          description
        });
      } else {
        const errorText = await jiraRes.text();
        throw new Error(`Jira returned status ${jiraRes.status}: ${errorText || "Unauthorized or Not Found"}`);
      }
    } catch (err: any) {
      console.warn("Jira API connection failed, providing simulated BDD mockup context:", err.message);
      const storyId = req.body.storyId || "STORY-123";
      res.status(200).json({
        success: false,
        error: err.message,
        simulated: true,
        summary: `Ref: ${storyId} - User Authentication and Profile View`,
        rawText: `JIRA STORY: ${storyId}\nSUMMARY: User Authentication and Profile View\n\n[Jira API Notice] Connection failed: ${err.message}.\n[Jira API Notice] Loading cached mock story content from local repository.\n\nSCENARIO: User logs in with valid credentials\n  Given the user navigates to "/login"\n  When the user enters username "test_qa" and password "SecurePass123"\n  And clicks the login button\n  Then they should be redirected to the dashboard\n  And see a welcome header displaying "Welcome, test_qa"\n\nSCENARIO: User logs out safely\n  Given the user is on the dashboard\n  When they click the logout menu option\n  Then they should be redirected back to the "/login" page\n  And no longer see their user dashboard profile or token`
      });
    }
  });

  // Git Repository Upload (Commit & Remote Push) Endpoint
  app.post("/api/git/upload", async (req, res) => {
    const { files, repoUrl, branch, token } = req.body;
    
    if (!files || files.length === 0) {
      return res.status(400).json({ error: "No files provided to upload." });
    }
    if (!repoUrl) {
      return res.status(400).json({ error: "Repository URL is required." });
    }
    
    const targetBranch = branch || "main";
    const tempDir = path.join(os.tmpdir(), `playq-push-${Date.now()}`);
    
    try {
      console.log(`Setting up local temporary Git repository at: ${tempDir}`);
      fs.mkdirSync(tempDir, { recursive: true });
      
      // Write files
      for (const file of files) {
        const filePath = path.join(tempDir, file.path);
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, file.content, "utf8");
      }
      
      // Setup authenticated remote URL
      let authUrl = repoUrl;
      if (repoUrl.startsWith("https://")) {
        authUrl = `https://oauth2:${token}@${repoUrl.substring(8)}`;
      }
      
      // Execute git command chain synchronously/safely
      const cmd = [
        `cd ${tempDir}`,
        `git init`,
        `git config user.name "PlayQ Code Gen Agent"`,
        `git config user.email "agent@playq.ai"`,
        `git add .`,
        `git commit -m "Auto-generated modular Playwright POM repository by PlayQ Agent"`,
        `git branch -M ${targetBranch}`,
        `git remote add origin "${authUrl}"`,
        `git push -u origin ${targetBranch} --force`
      ].join(" && ");
      
      console.log(`Executing remote repository upload push...`);
      
      exec(cmd, (error, stdout, stderr) => {
        // Clean up tmp directory
        try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch (e) {}
        
        if (error) {
          console.error("Git push failed:", stderr);
          return res.status(500).json({
            success: false,
            error: error.message,
            stderr: stderr || "Unknown Git push failure"
          });
        }
        
        console.log("Git upload succeeded:", stdout);
        return res.json({
          success: true,
          stdout: stdout || "Push completed successfully!"
        });
      });
      
    } catch (err: any) {
      console.error("Git workspace creation failed:", err);
      try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch (e) {}
      return res.status(500).json({
        success: false,
        error: err.message
      });
    }
  });

  // GitHub Integration: Verify Token & Get Authenticated User Details + Orgs
  app.post("/api/github/user", async (req, res) => {
    try {
      const { token } = req.body;
      if (!token) {
        return res.status(400).json({ error: "GitHub Personal Access Token is required." });
      }

      const headers = {
        Authorization: `Bearer ${token.trim()}`,
        "User-Agent": "PlayQ-QA-Agent-App",
        Accept: "application/vnd.github.v3+json",
      };

      const userRes = await fetch("https://api.github.com/user", { headers });
      if (!userRes.ok) {
        const errText = await userRes.text();
        return res.status(userRes.status).json({
          error: `GitHub authentication failed (${userRes.status}): ${errText || "Invalid or expired token"}`
        });
      }

      const userData = await userRes.json();

      let orgs: any[] = [];
      try {
        const orgsRes = await fetch("https://api.github.com/user/orgs", { headers });
        if (orgsRes.ok) {
          orgs = await orgsRes.json();
        }
      } catch (e) {
        console.warn("Failed to fetch GitHub orgs:", e);
      }

      res.json({
        success: true,
        user: {
          login: userData.login,
          name: userData.name || userData.login,
          avatarUrl: userData.avatar_url,
          htmlUrl: userData.html_url,
          publicRepos: userData.public_repos || 0,
          privateRepos: userData.total_private_repos || 0,
          email: userData.email,
          bio: userData.bio
        },
        orgs: orgs.map((o: any) => ({
          login: o.login,
          avatarUrl: o.avatar_url,
          description: o.description
        }))
      });
    } catch (err: any) {
      console.error("GitHub user verification error:", err);
      res.status(500).json({ error: err.message || "Failed to verify GitHub token." });
    }
  });

  // GitHub Integration: Fetch User / Organization Repositories
  app.post("/api/github/repos", async (req, res) => {
    try {
      const { token, ownerType, ownerName } = req.body;
      if (!token) return res.status(400).json({ error: "Token required" });

      const headers = {
        Authorization: `Bearer ${token.trim()}`,
        "User-Agent": "PlayQ-QA-Agent-App",
        Accept: "application/vnd.github.v3+json",
      };

      let url = "https://api.github.com/user/repos?per_page=100&sort=updated";
      if (ownerType === "org" && ownerName) {
        url = `https://api.github.com/orgs/${ownerName}/repos?per_page=100&sort=updated`;
      }

      const reposRes = await fetch(url, { headers });
      if (!reposRes.ok) {
        const errText = await reposRes.text();
        return res.status(reposRes.status).json({ error: errText || "Failed to fetch repositories" });
      }

      const reposData = await reposRes.json();
      const repos = reposData.map((r: any) => ({
        id: r.id,
        name: r.name,
        fullName: r.full_name,
        isPrivate: r.private,
        htmlUrl: r.html_url,
        cloneUrl: r.clone_url,
        defaultBranch: r.default_branch || "main",
        description: r.description,
        updatedAt: r.updated_at
      }));

      res.json({ success: true, repos });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // GitHub Integration: Create New Repository on Personal or Org Account
  app.post("/api/github/create-repo", async (req, res) => {
    try {
      const { token, name, description, isPrivate, ownerType, orgName } = req.body;
      if (!token) return res.status(400).json({ error: "Token required" });
      if (!name) return res.status(400).json({ error: "Repository name is required" });

      const headers = {
        Authorization: `Bearer ${token.trim()}`,
        "User-Agent": "PlayQ-QA-Agent-App",
        Accept: "application/vnd.github.v3+json",
        "Content-Type": "application/json"
      };

      let url = "https://api.github.com/user/repos";
      if (ownerType === "org" && orgName) {
        url = `https://api.github.com/orgs/${orgName}/repos`;
      }

      const cleanName = name.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "-");
      const body = {
        name: cleanName,
        description: description || "Auto-generated Playwright Page Object Model test automation repository by PlayQ Agent",
        private: Boolean(isPrivate),
        auto_init: false
      };

      const createRes = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(body)
      });

      if (!createRes.ok) {
        const errJson = await createRes.json().catch(() => null);
        const errMsg = errJson?.message || (await createRes.text());
        return res.status(createRes.status).json({
          error: `GitHub repository creation failed: ${errMsg}`
        });
      }

      const repo = await createRes.json();

      res.json({
        success: true,
        repo: {
          name: repo.name,
          fullName: repo.full_name,
          htmlUrl: repo.html_url,
          cloneUrl: repo.clone_url,
          isPrivate: repo.private,
          defaultBranch: repo.default_branch || "main"
        }
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // GitHub Integration: Commit & Push Workspace to GitHub Remote Repository
  app.post("/api/github/push", async (req, res) => {
    const { files, repoUrl, branch, token, commitMessage, createWorkflow } = req.body;

    if (!files || files.length === 0) {
      return res.status(400).json({ error: "No files provided to push." });
    }
    if (!repoUrl) {
      return res.status(400).json({ error: "Repository URL is required." });
    }
    if (!token) {
      return res.status(400).json({ error: "GitHub token is required." });
    }

    const targetBranch = branch || "main";
    const message = commitMessage || "feat: add auto-generated Playwright POM repository by PlayQ Agent";
    const tempDir = path.join(os.tmpdir(), `playq-gh-push-${Date.now()}`);

    try {
      fs.mkdirSync(tempDir, { recursive: true });

      const fileList = [...files];

      // Optionally inject GitHub Actions Playwright workflow
      if (createWorkflow) {
        const workflowContent = `name: Playwright Test Automation CI

on:
  push:
    branches: [ main, master ]
  pull_request:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  test:
    timeout-minutes: 60
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v4
    - uses: actions/setup-node@v4
      with:
        node-version: lts/*
    - name: Install dependencies
      run: npm ci || npm install
    - name: Install Playwright Browsers
      run: npx playwright install --with-deps
    - name: Run Playwright tests
      run: npm test || npx playwright test
    - uses: actions/upload-artifact@v4
      if: \${{ !cancelled() }}
      with:
        name: playwright-report
        path: playwright-report/
        retention-days: 30
`;
        fileList.push({
          path: ".github/workflows/playwright.yml",
          content: workflowContent
        });
      }

      // Write files to temp directory
      for (const file of fileList) {
        const filePath = path.join(tempDir, file.path);
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, file.content, "utf8");
      }

      // Setup authenticated remote URL
      let authUrl = repoUrl;
      if (repoUrl.startsWith("https://")) {
        const cleanUrl = repoUrl.replace(/^https:\/\/(.*@)?/, "");
        authUrl = `https://x-access-token:${token.trim()}@${cleanUrl}`;
      }

      const cmd = [
        `cd "${tempDir}"`,
        `git init`,
        `git config user.name "PlayQ Agent"`,
        `git config user.email "agent@playq.ai"`,
        `git add .`,
        `git commit -m "${message.replace(/"/g, '\\"')}"`,
        `git branch -M "${targetBranch}"`,
        `git remote add origin "${authUrl}"`,
        `git push -u origin "${targetBranch}" --force`
      ].join(" && ");

      exec(cmd, (error, stdout, stderr) => {
        try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch (e) {}

        if (error) {
          console.error("Git push failed:", stderr);
          return res.status(500).json({
            success: false,
            error: error.message,
            stderr: stderr || "Failed to push to GitHub remote repository."
          });
        }

        return res.json({
          success: true,
          branch: targetBranch,
          stdout: stdout || "Push completed successfully!"
        });
      });

    } catch (err: any) {
      try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch (e) {}
      res.status(500).json({ error: err.message });
    }
  });

  // Code Generation Endpoint with Custom AI Providers & QA Reporting
  app.post("/api/generate", async (req, res) => {
    try {
      const { requirements, scenarios, settings, aiConfig } = req.body;

      if (!requirements && (!scenarios || scenarios.length === 0)) {
        return res.status(400).json({ error: "Missing requirements or scenarios text to generate from." });
      }

      const systemInstruction = `You are an expert test automation engineer specializing in Playwright, TypeScript, and the PlayQ quality framework.
Your task is to take testing requirements/test cases, parse them, and generate a fully runnable Playwright/TypeScript automation repository.

You MUST map test steps directly to modular Page Objects (Page Object Model design).
You MUST generate clean, modular page object classes in \`src/pages/\` or \`pages/\`.
Each Page Object should contain:
1. Well-defined selectors stored as properties or get-accessors.
2. Direct action methods (e.g. \`login(username, password)\`, \`addToCart(itemId)\`, etc.).
3. Clear descriptions.

You MUST generate tests inside a \`tests/\` or \`specs/\` directory.
To ensure modularity and make it "PlayQ-compliant", define a Custom Fixtures file (\`tests/fixtures.ts\`) that overrides or extends the Playwright 'test' to inject these Page Objects automatically.

COGNITIVE QA ERROR DETECTION AND REPORTING EXCELLENCE:
As part of your generation, you MUST audit the source requirements and user-provided scenarios for any issues.
You must populate the "errorsAndWarnings" array and the "summaryReport" structure.
Identify and log items under these categories:
1. "ambiguity": Requirements with missing data, unclear selectors, or generic behaviors (e.g. "click the correct button", "login with some user").
2. "unparseable": Steps that do not conform to logical BDD/Gherkin or cannot be cleanly automated (e.g. "manual visual verification of background color gradients").
3. "conflict": Steps or locator properties that contradict each other (e.g., REQ-1 specifies entering Username in a text field, but REQ-2 implies selecting Username from a dropdown).
4. "structure": File parsing, formatting inconsistencies, or missing configuration details.
5. "general": General warnings, fallback notifications, or other manual validation alerts.

For each logged issue:
- Assign an id (e.g. "err-001", "warn-001").
- Define the severity ("info", "warning", "error").
- Add a clear message and context explanation.

For the "summaryReport":
- Provide a summary count of successes, errors, and warnings.
- Build a list of "manualReviewItems" outlining exact steps the human QA engineer must review or clarify.

Return your response strictly in the specified JSON schema format. Ensure the generated code is completely production-ready, without truncated segments or generic "// implement here" comments.`;

      const prompt = `Requirements Content / Input:
${requirements || ""}

Existing User Scenarios (if any, use these to align generation):
${scenarios ? JSON.stringify(scenarios, null, 2) : "None provided"}

Generator Settings:
- Base URL: ${settings.baseUrl || "https://example.com"}
- Default Timeout: ${settings.defaultTimeout || 10000}ms
- Target Browsers: ${settings.targetBrowsers?.join(", ") || "chromium"}
- Screenshots on Failure: ${settings.generateScreenshots ? "Yes" : "No"}
- Trace on Failure: ${settings.generateTrace ? "Yes" : "No"}
- Framework style: ${
  settings.framework === "cucumber"
    ? "Cucumber JS + Playwright BDD (Gherkin feature files in features/, step definitions in features/step_definitions/, cucumber.js config, and Page Objects)"
    : settings.framework === "standard"
    ? "Standard Playwright Page Object Model (POM with page classes in pages/ and spec files in tests/)"
    : "PlayQ / PLAQ Framework (POM + Custom Fixtures test.extend and playq.config.ts)"
}

Please generate the structured workspace JSON. Make sure you return Page Objects, file list (with exact TypeScript and Config file code), a list of parsed scenarios mapped to those page objects, a comprehensive list of errorsAndWarnings auditing the input, and a summaryReport. Ensure the generated code is completely functional and production-ready!`;

      let generatedData: any = null;
      let fellBack = false;
      let fallbackWarning = "";

      // Try external AI provider if requested
      if (aiConfig && aiConfig.provider !== "gemini") {
        try {
          console.log(`Using custom AI Provider: ${aiConfig.provider}`);
          const rawResponseText = await callExternalAiProvider(aiConfig, systemInstruction, prompt);
          generatedData = JSON.parse(rawResponseText.trim());
        } catch (apiError: any) {
          console.warn(`Custom AI Provider (${aiConfig.provider}) failed: ${apiError.message}. Falling back to default Gemini-3.5-Flash.`);
          fellBack = true;
          fallbackWarning = `Custom AI Provider (${aiConfig.provider}) failed: ${apiError.message}. Fell back to Gemini-3.5-Flash automatically to preserve generation.`;
        }
      }

      // If no custom generator was run, or if it failed/fell back, call standard Gemini
      if (!generatedData) {
        console.log("Calling Gemini 3.5 Flash for Playwright generation...");
        const response = await ai.models.generateContent({
          model: "gemini-3.5-flash",
          contents: prompt,
          config: {
            systemInstruction: systemInstruction,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: {
                  type: Type.STRING,
                  description: "A summary of the generated Playwright repository structure and design details.",
                },
                files: {
                  type: Type.ARRAY,
                  description: "The complete files of the generated Playwright runnable repository.",
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      path: {
                        type: Type.STRING,
                        description: "Relative path of the file in the workspace.",
                      },
                      content: {
                        type: Type.STRING,
                        description: "Complete file contents.",
                      },
                    },
                    required: ["path", "content"],
                  },
                },
                scenarios: {
                  type: Type.ARRAY,
                  description: "Parsed list of scenarios extracted from requirements, showing the step-by-step POM mapping.",
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      title: { type: Type.STRING },
                      description: { type: Type.STRING },
                      steps: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            id: { type: Type.STRING },
                            text: { type: Type.STRING, description: "Raw text of the step." },
                            mappedPage: { type: Type.STRING, description: "Page Object class name." },
                            mappedAction: { type: Type.STRING, description: "Page Object method signature." },
                            status: { type: Type.STRING, description: "'mapped' or 'unmapped'" },
                          },
                          required: ["id", "text", "mappedPage", "mappedAction", "status"],
                        },
                      },
                    },
                    required: ["id", "title", "steps"],
                  },
                },
                pageObjectsMap: {
                  type: Type.ARRAY,
                  description: "Details about the modular Page Objects generated.",
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      pageName: { type: Type.STRING, description: "Name of the Page Object class." },
                      description: { type: Type.STRING, description: "Role of this page object." },
                      locators: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            name: { type: Type.STRING },
                            selector: { type: Type.STRING },
                            type: { type: Type.STRING },
                          },
                          required: ["name", "selector", "type"],
                        },
                      },
                      actions: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            name: { type: Type.STRING },
                            description: { type: Type.STRING },
                            code: { type: Type.STRING },
                          },
                          required: ["name", "description", "code"],
                        },
                      },
                    },
                    required: ["pageName", "description", "locators", "actions"],
                  },
                },
                errorsAndWarnings: {
                  type: Type.ARRAY,
                  description: "List of audited issues, ambiguities, or locator conflicts found during parsing.",
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      severity: { type: Type.STRING, description: "'info' | 'warning' | 'error'" },
                      category: { type: Type.STRING, description: "'ambiguity' | 'unparseable' | 'conflict' | 'structure' | 'general'" },
                      message: { type: Type.STRING },
                      context: { type: Type.STRING },
                    },
                    required: ["id", "severity", "category", "message"],
                  },
                },
                summaryReport: {
                  type: Type.OBJECT,
                  description: "Brief metrics summary report of the conversion process.",
                  properties: {
                    successfulConversionsCount: { type: Type.INTEGER },
                    errorsCount: { type: Type.INTEGER },
                    warningsCount: { type: Type.INTEGER },
                    manualReviewItems: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: ["successfulConversionsCount", "errorsCount", "warningsCount", "manualReviewItems"],
                },
              },
              required: ["summary", "files", "scenarios", "pageObjectsMap", "errorsAndWarnings", "summaryReport"],
            },
          },
        });

        const responseText = response.text;
        if (!responseText) {
          throw new Error("No text content returned from Gemini model.");
        }
        generatedData = JSON.parse(responseText.trim());
      }

      // Append fallback warnings into the QA logs if applicable
      if (fellBack && generatedData) {
        if (!generatedData.errorsAndWarnings) {
          generatedData.errorsAndWarnings = [];
        }
        generatedData.errorsAndWarnings.push({
          id: `warn-fallback-${Date.now()}`,
          severity: "warning",
          category: "general",
          message: fallbackWarning,
          context: "AI Generation Pipeline"
        });
        
        if (generatedData.summaryReport) {
          generatedData.summaryReport.warningsCount = (generatedData.summaryReport.warningsCount || 0) + 1;
          generatedData.summaryReport.manualReviewItems = generatedData.summaryReport.manualReviewItems || [];
          generatedData.summaryReport.manualReviewItems.push("Verify AI Provider connection settings or API credentials for custom generation.");
        }
      }

      res.json(generatedData);
    } catch (error: any) {
      console.error("Generation failed:", error);
      res.status(500).json({ error: error.message || "Internal generation error" });
    }
  });

  // Mock Test Data Generation Endpoint
  app.post("/api/generate-mock-data", async (req, res) => {
    try {
      const {
        scenarios = [],
        pageObjectsMap = [],
        format = "json",
        recordCount = 10,
        includeEdgeCases = true,
        includeNegativeCases = true,
        customFields = [],
        aiConfig
      } = req.body;

      const formatExt = format === "csv" ? "csv" : "json";
      const filePath = `data/test-data.${formatExt}`;

      const systemInstruction = `You are an expert QA Data Architect and Playwright Automation Specialist.
Your job is to generate a realistic, high-quality mock test dataset for data-driven testing in Playwright based on the provided test scenarios and page objects.

Generate exactly ${recordCount} records.
${includeEdgeCases ? "Include edge cases (max length string, special characters @#$%, boundary numbers, empty strings)." : ""}
${includeNegativeCases ? "Include negative test cases (invalid email, wrong password, expired data, unauthorized flags)." : ""}

You must return:
1. "content": The string content of the data file (${format === "csv" ? "CSV formatted with header line and comma separation" : "Pretty-printed JSON array"}).
2. "records": The JSON array of generated record objects (each object having keys corresponding to input fields, testCaseId, testCaseName, category, etc.).
3. "playwrightSnippet": A complete, clean Playwright TypeScript code snippet demonstrating how to import and iterate over this dataset (${filePath}) for data-driven testing in Playwright.`;

      const prompt = `Test Scenarios Context:
${JSON.stringify(scenarios, null, 2)}

Page Objects Context:
${JSON.stringify(pageObjectsMap, null, 2)}

User Custom Fields (if specified):
${JSON.stringify(customFields)}

Options:
- Data Format: ${format}
- Record Count: ${recordCount}
- Include Edge Cases: ${includeEdgeCases}
- Include Negative Test Cases: ${includeNegativeCases}
- Target File Path: ${filePath}`;

      let generatedData: any = null;

      // Try custom AI provider if configured
      if (aiConfig && aiConfig.provider !== "gemini" && aiConfig.apiKey) {
        try {
          const rawText = await callExternalAiProvider(aiConfig, systemInstruction, prompt);
          generatedData = JSON.parse(rawText.trim());
        } catch (err: any) {
          console.warn("External AI provider failed for mock data, falling back to Gemini:", err.message);
        }
      }

      if (!generatedData) {
        try {
          const response = await ai.models.generateContent({
            model: "gemini-3.5-flash",
            contents: prompt,
            config: {
              systemInstruction,
              responseMimeType: "application/json",
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  content: { type: Type.STRING, description: "Raw content of JSON or CSV file" },
                  records: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                    },
                    description: "List of record objects"
                  },
                  playwrightSnippet: { type: Type.STRING, description: "Playwright TS code snippet showing data-driven testing" }
                },
                required: ["content", "records", "playwrightSnippet"]
              }
            }
          });

          if (response.text) {
            generatedData = JSON.parse(response.text.trim());
          }
        } catch (geminiErr: any) {
          console.warn("Gemini mock data call failed, using synthetic offline generator:", geminiErr.message);
        }
      }

      // Fallback synthetic generator if AI calls were unavailable or failed
      if (!generatedData || !generatedData.records) {
        const records: any[] = [];
        const types = ["positive", "edge_case", "negative"];

        for (let i = 1; i <= recordCount; i++) {
          const type = includeEdgeCases && i % 3 === 0 ? "edge_case" : (includeNegativeCases && i % 4 === 0 ? "negative" : "positive");
          
          let username = `qa_user_${i}`;
          let email = `user_${i}@example.com`;
          let password = `Pass!23_${i}`;
          let expectedStatus = "success";
          let notes = "Standard happy path test case";

          if (type === "edge_case") {
            username = `usr_very_long_name_boundary_test_case_${i}_qwertyuiop`;
            email = `edge.cases+test_${i}@sub.domain.co.uk`;
            password = `P@ss!#$&*()_${i}_<script>`;
            expectedStatus = "handled_gracefully";
            notes = "Boundary value and special characters input";
          } else if (type === "negative") {
            username = `invalid_usr_${i}`;
            email = `broken_email_format_${i}`;
            password = `wrong_pass`;
            expectedStatus = "error_displayed";
            notes = "Intentionally invalid input to verify validation alert";
          }

          records.push({
            testCaseId: `TC-${100 + i}`,
            testCaseName: `Data Test Run ${i} (${type})`,
            category: type,
            username,
            email,
            password,
            expectedStatus,
            notes
          });
        }

        let content = "";
        if (format === "csv") {
          const headers = Object.keys(records[0] || {});
          const csvLines = [headers.join(",")];
          records.forEach((rec) => {
            const values = headers.map((h) => {
              const val = String(rec[h] ?? "").replace(/"/g, '""');
              return val.includes(",") || val.includes("\n") || val.includes('"') ? `"${val}"` : val;
            });
            csvLines.push(values.join(","));
          });
          content = csvLines.join("\n");
        } else {
          content = JSON.stringify(records, null, 2);
        }

        const snippet = `import { test, expect } from '@playwright/test';
import testData from '../${filePath}'; // Data-driven test fixture

test.describe('Data-Driven Requirement Testing Suite', () => {
  for (const data of testData) {
    test(\`[\${data.testCaseId}] \${data.testCaseName}\`, async ({ page }) => {
      // 1. Navigate to target URL
      await page.goto('/login');
      
      // 2. Fill credentials from mock test data row
      await page.fill('input[name="username"]', data.username);
      await page.fill('input[name="password"]', data.password);
      await page.click('button[type="submit"]');

      // 3. Verify outcome based on expected test status
      if (data.expectedStatus === 'success') {
        await expect(page.locator('.welcome-banner')).toBeVisible();
      } else {
        await expect(page.locator('.error-message')).toBeVisible();
      }
    });
  }
});`;

        generatedData = {
          content,
          records,
          playwrightSnippet: snippet
        };
      }

      return res.json({
        success: true,
        filePath,
        fileName: `test-data.${formatExt}`,
        format,
        content: generatedData.content,
        records: generatedData.records,
        playwrightSnippet: generatedData.playwrightSnippet
      });

    } catch (err: any) {
      console.error("Mock data generation error:", err);
      res.status(500).json({ error: err.message || "Failed to generate mock test data." });
    }
  });

  // Vite Server Integration for standard development and full-stack rendering
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
