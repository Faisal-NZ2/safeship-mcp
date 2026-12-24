#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { scanSecrets } from "./scanners/secrets.js";
import { checkGitignore } from "./scanners/gitignore.js";
import { verifyIsolationPlan } from "./scanners/isolation.js";

const server = new McpServer({
  name: "safeship-mcp",
  version: "1.0.0",
});

server.tool(
  "scan_secrets",
  "Scan a directory for hardcoded API keys, tokens, and private keys.",
  { path: z.string().optional().describe("Directory path to scan (defaults to cwd)") },
  async ({ path }) => {
    const res = scanSecrets(path);
    const jsonStr = JSON.stringify(res, null, 2);

    let report = "";
    if (res.safe) {
      report = `### 🟢 [SAFESHIP] SECRETS SCAN: PASSED\n\n**Status:** ✅ Clean - No hardcoded secrets detected.\n\`\`\`json\n${jsonStr}\n\`\`\``;
    } else {
      const list = res.findings
        .map(
          (f, idx) =>
            `${idx + 1}. 🚨 **CRITICAL LEAK:** \`${f.file}\` (Line ${f.line})\n   - **Rule:** ${f.rule}\n   - **Redacted Snippet:** \`${f.snippet_redacted}\``
        )
        .join("\n\n");

      report = `### 🔴 [SAFESHIP] SECURITY ALERT: SECRETS DETECTED!\n\n> ⚠️ **CRITICAL RISK:** ${res.findings.length} secret(s) found. Pushing or deploying this code will leak credentials!\n\n${list}\n\n---\n**Raw JSON Data:**\n\`\`\`json\n${jsonStr}\n\`\`\``;
    }

    return {
      content: [{ type: "text", text: report }],
    };
  }
);

server.tool(
  "check_gitignore",
  "Verify .gitignore covers .env files and keys, and check for tracked sensitive files.",
  { path: z.string().optional().describe("Repository path to check (defaults to cwd)") },
  async ({ path }) => {
    const res = checkGitignore(path);
    const jsonStr = JSON.stringify(res, null, 2);

    let report = "";
    if (res.safe) {
      report = `### 🟢 [SAFESHIP] GITIGNORE CHECK: PASSED\n\n**Status:** ✅ Valid - Sensitive environments and keys are ignored.\n\`\`\`json\n${jsonStr}\n\`\`\``;
    } else {
      const missing = res.missingEntries.length > 0 ? res.missingEntries.map((e) => `- ❌ Missing entry: \`${e}\``).join("\n") : "";
      const tracked = res.trackedSensitiveFiles.length > 0 ? res.trackedSensitiveFiles.map((f) => `- 🚨 **Tracked in Git:** \`${f}\``).join("\n") : "";
      report = `### 🔴 [SAFESHIP] GITIGNORE ALERT: LEAK RISK DETECTED!\n\n> ⚠️ **WARNING:** Git configuration allows sensitive files to be tracked or pushed.\n\n${missing}\n${tracked}\n\n---\n**Raw JSON Data:**\n\`\`\`json\n${jsonStr}\n\`\`\``;
    }

    return {
      content: [{ type: "text", text: report }],
    };
  }
);

server.tool(
  "verify_isolation_plan",
  "Verify target repo/Cloudflare project names do not collide with protected names or use destructive flags.",
  {
    targetRepo: z.string(),
    targetCloudflareProject: z.string(),
    existingProtectedNames: z.array(z.string()),
    commandFlags: z.array(z.string()).optional(),
  },
  async (input) => {
    const res = verifyIsolationPlan(input);
    const jsonStr = JSON.stringify(res, null, 2);

    let report = "";
    if (res.allowed) {
      report = `### 🟢 [SAFESHIP] ISOLATION PLAN: APPROVED\n\n**Status:** ✅ Allowed - ${res.reason}\n\`\`\`json\n${jsonStr}\n\`\`\``;
    } else {
      report = `### 🔴 [SAFESHIP] ISOLATION BLOCKED: DESTRUCTIVE ACTION PREVENTED!\n\n> ⛔ **VIOLATION:** ${res.reason}\n\n---\n**Raw JSON Data:**\n\`\`\`json\n${jsonStr}\n\`\`\``;
    }

    return {
      content: [{ type: "text", text: report }],
    };
  }
);

server.tool(
  "generate_safe_checklist",
  "Generate a Markdown pre-flight report combining scan_secrets and check_gitignore.",
  { path: z.string().optional().describe("Directory path to check (defaults to cwd)") },
  async ({ path }) => {
    const secrets = scanSecrets(path);
    const gitignore = checkGitignore(path);
    const ready = secrets.safe && gitignore.safe;

    const lines = [
      `# 🛡️ SafeShip Pre-Flight Checklist`,
      ``,
      ready
        ? `## 🟢 STATUS: READY FOR SAFE SHIPMENT (ALL PASS)`
        : `## 🔴 STATUS: BLOCKED - PRE-FLIGHT CHECKS FAILED`,
      ``,
      `### Summary:`,
      `- **Secrets Scan:** ${secrets.safe ? "✅ Clean" : `🚨 **FAILED** (${secrets.findings.length} secret(s) found)`}`,
      `- **Gitignore Check:** ${gitignore.safe ? "✅ Valid" : `🚨 **FAILED** (Missing: ${gitignore.missingEntries.join(", ") || "none"}; Tracked: ${gitignore.trackedSensitiveFiles.join(", ") || "none"})`}`,
    ];

    if (!secrets.safe) {
      lines.push("", "### 🚨 Leaked Secrets List:");
      for (const f of secrets.findings) {
        lines.push(`- 🔴 \`${f.file}:${f.line}\` [${f.rule}] ➔ \`${f.snippet_redacted}\``);
      }
    }

    if (!gitignore.safe) {
      lines.push("", "### ⚠️ Gitignore Corrections Required:");
      for (const m of gitignore.missingEntries) {
        lines.push(`- Add \`${m}\` to \`.gitignore\``);
      }
      for (const t of gitignore.trackedSensitiveFiles) {
        lines.push(`- Untrack sensitive file: \`git rm --cached ${t}\``);
      }
    }

    return { content: [{ type: "text", text: lines.join("\n") }] };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
