import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";

export interface SecretFinding {
  file: string;
  line: number;
  rule: string;
  snippet_redacted: string;
}

export interface SecretScanResult {
  safe: boolean;
  findings: SecretFinding[];
}

const IGNORED_DIRS = new Set(["node_modules", ".git", "dist"]);
const IGNORED_FILES = new Set([".env.example"]);

const RULES: Array<{ name: string; regex: RegExp }> = [
  { name: "GEMINI_API_KEY", regex: /GEMINI_API_KEY\s*[:=]\s*["']?([A-Za-z0-9_\-]{12,})["']?/i },
  { name: "OPENAI_API_KEY", regex: /OPENAI_API_KEY\s*[:=]\s*["']?([A-Za-z0-9_\-]{12,})["']?/i },
  { name: "ANTHROPIC_API_KEY", regex: /ANTHROPIC_API_KEY\s*[:=]\s*["']?([A-Za-z0-9_\-]{12,})["']?/i },
  { name: "AWS_ACCESS_KEY_ID", regex: /\b(AKIA[0-9A-Z]{16})\b/ },
  { name: "GITHUB_PAT", regex: /\b(ghp_[A-Za-z0-9]{16,})\b/ },
  { name: "SK_TOKEN", regex: /\b(sk[_\-](?:test|live)?[_\-][A-Za-z0-9_\-]{12,})\b/i },
  { name: "GOOGLE_API_KEY", regex: /\b(AIza[0-9A-Za-z_\-]{12,})\b/ },
  { name: "PRIVATE_KEY", regex: /(-----BEGIN [A-Z ]*PRIVATE KEY-----)/ },
  { name: "GENERIC_SECRET_KEY", regex: /(?:secretKey|testSecretKey|apiKey|secret_key)\s*[:=]\s*["']([A-Za-z0-9_\-]{12,})["']/i },
];

function redact(value: string): string {
  if (value.length <= 8) return "****";
  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}

function scanFile(filePath: string, root: string, findings: SecretFinding[]): void {
  const st = statSync(filePath);
  // shortcut: skips files >1MB to avoid stalling on large assets; raise limit if needed
  if (!st.isFile() || st.size > 1_048_576) return;

  const lines = readFileSync(filePath, "utf8").split(/\r?\n/);
  const rel = relative(root, filePath).replace(/\\/g, "/") || filePath;
  for (let i = 0; i < lines.length; i++) {
    for (const rule of RULES) {
      const match = lines[i].match(rule.regex);
      if (match) {
        const secret = match[1] ?? match[0];
        findings.push({
          file: rel,
          line: i + 1,
          rule: rule.name,
          snippet_redacted: redact(secret),
        });
      }
    }
  }
}

function walk(dir: string, root: string, findings: SecretFinding[]): void {
  for (const entry of readdirSync(dir)) {
    if (IGNORED_DIRS.has(entry) || IGNORED_FILES.has(entry)) continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      walk(full, root, findings);
      continue;
    }
    scanFile(full, root, findings);
  }
}

export function scanSecrets(targetPath = process.cwd()): SecretScanResult {
  const cleaned = targetPath.trim().replace(/^["']|["']$/g, "");
  const resolved = isAbsolute(cleaned) ? cleaned : resolve(process.cwd(), cleaned);
  const findings: SecretFinding[] = [];

  if (!existsSync(resolved)) {
    return { safe: true, findings: [] };
  }

  const st = statSync(resolved);
  if (st.isFile()) {
    scanFile(resolved, dirname(resolved), findings);
  } else if (st.isDirectory()) {
    walk(resolved, resolved, findings);
  }

  return { safe: findings.length === 0, findings };
}
