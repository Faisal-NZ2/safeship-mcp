<p align="center">
  <img src="assets/logo.svg" alt="SafeShip MCP Logo" width="96" height="96" />
</p>

<h1 align="center">safeship-mcp</h1>

<p align="center">
  Pre-flight security and isolation guardrail MCP server for AI coding agents before <code>git push</code> or <code>wrangler deploy</code>.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/License-MIT-10B981?style=flat-square" alt="MIT License" />
  <img src="https://img.shields.io/badge/Node.js-%3E%3D18-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js >= 18" />
  <img src="https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/MCP-Ready-0F172A?style=flat-square" alt="MCP Ready" />
</p>

---

## Why SafeShip?

AI coding agents move fast—and occasionally push `.env.local` to a public repo or overwrite a live Cloudflare Pages/Workers project. `safeship-mcp` runs **100% locally** over `stdio` with zero external API calls, giving your agent a deterministic pre-flight gate.

```mermaid
flowchart LR
    A[Agent: Before push / deploy] --> B[SafeShip Pre-Flight]
    B --> C[generate_safe_checklist]
    C --> D[scan_secrets + check_gitignore]
    B --> E[verify_isolation_plan]
    D & E --> F{All Checks Pass?}
    F -- Yes --> G[Proceed with Push / Deploy]
    F -- No --> H[Abort & Report Redacted Findings]
```

## Demo

<p align="center">
  <img src="assets/demo.gif" alt="SafeShip MCP 15-second demo" width="760" />
</p>

## Terminal Preview

```text
$ safeship-mcp -> scan_secrets
### 🔴 [SAFESHIP] SECURITY ALERT: SECRETS DETECTED!

> ⚠️ CRITICAL RISK: 1 secret(s) found. Pushing or deploying this code will leak credentials!

1. 🚨 CRITICAL LEAK: `src/config.ts` (Line 14)
   - Rule: GOOGLE_API_KEY
   - Redacted Snippet: `AIza...2345`

# After moving the key to .env (ignored by .gitignore):
$ safeship-mcp -> generate_safe_checklist
# 🛡️ SafeShip Pre-Flight Checklist

## 🟢 STATUS: READY FOR SAFE SHIPMENT (ALL PASS)

### Summary:
- **Secrets Scan:** ✅ Clean
- **Gitignore Check:** ✅ Valid
```

## Quick Start

### 1. Run via `npx` or From Source

**Option A — `npx` (when published to npm):**
```bash
npx safeship-mcp
```

**Option B — From Source (recommended for local auditing or before npm publish):**
```bash
cd ~
git clone https://github.com/Faisal-NZ2/safeship-mcp.git
cd safeship-mcp
npm install
npm run build
```
Then point your MCP client to `node /absolute/path/to/safeship-mcp/dist/index.js` (see step 2 below).

> **Note:** Running `npx safeship-mcp` or `node dist/index.js` directly in a terminal will appear to hang silently—that is normal because it is a `stdio` MCP server waiting for an AI client. Press `Ctrl + C` to stop it. To test it visually in your browser (`localhost`), run:
> ```bash
> npx @modelcontextprotocol/inspector node dist/index.js
> ```

### 2. Configure Your AI Agent / Editor

**Claude Desktop / Claude Code (`claude_desktop_config.json`):**
```json
{
  "mcpServers": {
    "safeship": {
      "command": "node",
      "args": ["/absolute/path/to/safeship-mcp/dist/index.js"]
    }
  }
}
```

**Antigravity (`mcp_config.json`):**
```json
{
  "mcpServers": {
    "safeship": {
      "command": "node",
      "args": ["/absolute/path/to/safeship-mcp/dist/index.js"]
    }
  }
}
```

**Cursor (Settings > Features > MCP > Add New MCP Server):**
- **Name:** `safeship`
- **Type:** `command`
- **Command:** `node /absolute/path/to/safeship-mcp/dist/index.js`

*(Replace `node ...` with `npx -y safeship-mcp` if using the published npm package.)*

### 3. Enforce Pre-Flight Checks in Agent Rules

An MCP server exposes tools to the agent—it does **not** hook into or intercept shell commands (`git push`, `wrangler deploy`) at the OS level. To make your agent run SafeShip automatically before every push or deploy, add this to your `CLAUDE.md`, `AGENTS.md`, or `GEMINI.md`:

```markdown
Before running `git push` or `wrangler deploy`:
1. Call `generate_safe_checklist` on the project directory.
2. Call `verify_isolation_plan` with `existingProtectedNames` set to your live/production repo and Cloudflare project names.
3. Abort immediately if either check fails.
```

---

## How Developers Test SafeShip Locally

1. **Test `scan_secrets`:** Create a temporary file with a fake key (e.g., `const testKey = "AIzaFAKE_TEST_KEY_12345";`) and run `scan_secrets`. SafeShip flags the file and line number with a redacted snippet (`AIza...2345`).
2. **Test `check_gitignore`:** Remove `.env` from `.gitignore` and run `check_gitignore`. SafeShip returns `safe: false` and lists `missingEntries: [".env"]`.
3. **Test `verify_isolation_plan`:** Pass a `targetRepo` or `targetCloudflareProject` included in `existingProtectedNames` (or include `"--force"` in `commandFlags`). SafeShip returns `allowed: false`.
4. **Test via MCP Inspector UI:**
   ```bash
   npx @modelcontextprotocol/inspector node dist/index.js
   ```

## Tools Reference

| Tool | Purpose | Parameters | Key Output |
| --- | --- | --- | --- |
| `scan_secrets` | Scans a file or directory for API keys, tokens, and private keys (ignores `node_modules`, `.git`, `dist`, `.env.example`). | `path?: string` (defaults to `cwd`) | `{ safe, findings[] }` (redacted) |
| `check_gitignore` | Verifies `.gitignore` covers `.env`, `.env.local`, `.env*.local`, `*.pem` and checks `git ls-files`. | `path?: string` (defaults to `cwd`) | `{ safe, missingEntries, trackedSensitiveFiles }` |
| `verify_isolation_plan` | Ensures target names don't collide with `existingProtectedNames` and blocks `--force` / `-f` / `delete`. | `targetRepo: string`, `targetCloudflareProject: string`, `existingProtectedNames: string[]`, `commandFlags?: string[]` | `{ allowed, reason }` |
| `generate_safe_checklist` | Combines `scan_secrets` and `check_gitignore` into a concise Markdown pre-flight report. | `path?: string` (defaults to `cwd`) | Markdown checklist |

> **How `existingProtectedNames` works:** Pass your protected production repository and Cloudflare project names directly in the `existingProtectedNames` array argument (typically configured in your `CLAUDE.md` / `AGENTS.md` / `GEMINI.md` rule so the agent always supplies the same list).

## Security Notes

- **100% Local:** No network requests, telemetry, or external APIs.
- **Redacted Output:** Matched secrets are truncated (`AIza...2345`) and never printed in full.

## Contributing

1. Fork the repository and create a feature branch.
2. Run `npm install`, `npm run build`, and `npm test`.
3. Open a pull request with a clear description.

---

<p align="center">
  If this saved you from a leaked key or broken deploy, you can support the project via <a href="https://paypal.me/FaisalNZ1">PayPal</a>.
</p>
