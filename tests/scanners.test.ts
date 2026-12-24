import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { scanSecrets } from "../src/scanners/secrets.js";
import { checkGitignore } from "../src/scanners/gitignore.js";
import { verifyIsolationPlan } from "../src/scanners/isolation.js";

describe("safeship-mcp scanners", () => {
  it("scanSecrets detects and redacts fake keys while ignoring .env.example and node_modules", () => {
    const dir = mkdtempSync(join(tmpdir(), "safeship-secrets-"));
    try {
      writeFileSync(join(dir, ".env.example"), "GEMINI_API_KEY=AIzaFAKE_EXAMPLE_KEY_12345\n");
      mkdirSync(join(dir, "node_modules"));
      writeFileSync(join(dir, "node_modules", "dep.js"), "const k = 'AIzaFAKE_IGNORED_12345';\n");
      writeFileSync(join(dir, "config.ts"), "export const key = 'AIzaFAKE_TEST_KEY_12345';\n");

      const res = scanSecrets(dir);
      assert.equal(res.safe, false);
      assert.equal(res.findings.length, 1);
      assert.equal(res.findings[0].file, "config.ts");
      assert.equal(res.findings[0].rule, "GOOGLE_API_KEY");
      assert.equal(res.findings[0].snippet_redacted, "AIza...2345");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("checkGitignore reports missing entries and passes when all required entries exist", () => {
    const dir = mkdtempSync(join(tmpdir(), "safeship-gi-"));
    try {
      writeFileSync(join(dir, ".gitignore"), "node_modules/\n.env\n");
      const missing = checkGitignore(dir);
      assert.equal(missing.safe, false);
      assert.deepEqual(missing.missingEntries, [".env.local", ".env*.local", "*.pem"]);

      writeFileSync(join(dir, ".gitignore"), ".env\n.env.local\n.env*.local\n*.pem\n");
      const ok = checkGitignore(dir);
      assert.equal(ok.safe, true);
      assert.deepEqual(ok.missingEntries, []);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("verifyIsolationPlan blocks protected names and destructive flags", () => {
    const blockedName = verifyIsolationPlan({
      targetRepo: "prod-api",
      targetCloudflareProject: "new-worker",
      existingProtectedNames: ["PROD-API", "billing-pages"],
    });
    assert.equal(blockedName.allowed, false);

    const blockedFlag = verifyIsolationPlan({
      targetRepo: "safeship-mcp",
      targetCloudflareProject: "safeship-docs",
      existingProtectedNames: ["prod-api"],
      commandFlags: ["--force"],
    });
    assert.equal(blockedFlag.allowed, false);

    const allowed = verifyIsolationPlan({
      targetRepo: "safeship-mcp",
      targetCloudflareProject: "safeship-docs",
      existingProtectedNames: ["prod-api"],
    });
    assert.equal(allowed.allowed, true);
  });
});
