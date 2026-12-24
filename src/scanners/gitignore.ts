import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface GitignoreResult {
  safe: boolean;
  missingEntries: string[];
  trackedSensitiveFiles: string[];
}

const REQUIRED_ENTRIES = [".env", ".env.local", ".env*.local", "*.pem"];

export function checkGitignore(targetPath = process.cwd()): GitignoreResult {
  const gitignorePath = join(targetPath, ".gitignore");
  let missingEntries = [...REQUIRED_ENTRIES];

  if (existsSync(gitignorePath)) {
    const lines = new Set(
      readFileSync(gitignorePath, "utf8")
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith("#"))
    );
    missingEntries = REQUIRED_ENTRIES.filter((entry) => !lines.has(entry));
  }

  let trackedSensitiveFiles: string[] = [];
  try {
    const out = execFileSync("git", ["ls-files"], { cwd: targetPath, encoding: "utf8" });
    trackedSensitiveFiles = out
      .split(/\r?\n/)
      .map((f) => f.trim())
      .filter((f) => f && f !== ".env.example" && (f === ".env" || f.startsWith(".env.") || f.endsWith(".pem")));
  } catch {
    // Not a git repo or git unavailable; skip tracked-file check
  }

  return {
    safe: missingEntries.length === 0 && trackedSensitiveFiles.length === 0,
    missingEntries,
    trackedSensitiveFiles,
  };
}
