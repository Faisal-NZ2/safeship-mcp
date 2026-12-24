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
    A[Agent Request: push / deploy] --> B[SafeShip Scan]
    B --> C[scan_secrets]
    B --> D[check_gitignore]
    B --> E[verify_isolation_plan]
    C & D & E --> F{All Checks Pass?}
    F -- Yes --> G[Allow Push / Deploy]
    F -- No --> H[Block & Report Redacted Findings]
```

## Terminal Preview

```text
$ safeship-mcp -> scan_secrets
{
  "safe": false,
  "findings": [
    {
      "file": "src/config.ts",
      "line": 14,
      "rule": "GOOGLE_API_KEY",
      "snippet_redacted": "AIza...2345"
    }
  ]
}

# After moving key to .env (ignored by .gitignore):
$ safeship-mcp -> generate_safe_checklist
# SafeShip Pre-Flight Checklist

**Status:** PASS
- **Secrets Scan:** Clean
- **Gitignore Check:** Valid
```

## Demo

> Drop a 15-second terminal recording at `assets/demo.gif` using [VHS](https://github.com/charmbracelet/vhs) or `asciinema`:
> ```bash
> vhs demo.tape -o assets/demo.gif
> ```

## Quick Start

### 1. Installation

Run directly via `npx`:

```bash
npx safeship-mcp
```

### 2. Configure Your AI Agent / Editor

Add `safeship-mcp` to your MCP configuration file so your AI agent (Claude Code, Antigravity, Cursor, etc.) automatically gains pre-flight safety guardrails:

**For Claude Desktop / Claude Code (`claude_desktop_config.json`):**
```json
{
  "mcpServers": {
    "safeship": {
      "command": "npx",
      "args": ["-y", "safeship-mcp"]
    }
  }
}
```

**For Cursor (Settings > Features > MCP > Add New MCP Server):**
- **Name:** `safeship`
- **Type:** `command`
- **Command:** `npx -y safeship-mcp`

---

## How Developers Test SafeShip Locally

To verify SafeShip in action before deploying:

1. **Test `scan_secrets`:** Create a temporary test file with a fake key (e.g., `const testKey = "AIzaFAKE_TEST_KEY_12345";`) and run `scan_secrets`. SafeShip will flag the file and line number with a redacted snippet (`AIza...2345`).
2. **Test `check_gitignore`:** Remove `.env` from `.gitignore` and run `check_gitignore`. SafeShip will return `{ safe: false, missingEntries: [".env"] }`.
3. **Test `verify_isolation_plan`:** Pass a target repo name matching your protected production apps. SafeShip will return `{ allowed: false, reason: "..." }`.
4. **Test via MCP Inspector UI:**
   ```bash
   npx @modelcontextprotocol/inspector npx safeship-mcp
   ```

## Tools Reference

| Tool | Purpose | Key Output |
| --- | --- | --- |
| `scan_secrets` | Scans files for API keys, tokens, and private keys (ignores `node_modules`, `.git`, `dist`, `.env.example`). | `{ safe, findings[] }` (redacted) |
| `check_gitignore` | Verifies `.gitignore` covers `.env`, `.env.local`, `.env*.local`, `*.pem` and checks `git ls-files`. | `{ safe, missingEntries, trackedSensitiveFiles }` |
| `verify_isolation_plan` | Ensures target repo/Cloudflare names don't collide with protected names or use `--force` / `delete`. | `{ allowed, reason }` |
| `generate_safe_checklist` | Combines `scan_secrets` and `check_gitignore` into a concise Markdown pre-flight report. | Markdown checklist |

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
