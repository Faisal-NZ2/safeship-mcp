export interface IsolationInput {
  targetRepo: string;
  targetCloudflareProject: string;
  existingProtectedNames: string[];
  commandFlags?: string[];
}

export interface IsolationResult {
  allowed: boolean;
  reason: string;
}

const DESTRUCTIVE_FLAGS = new Set(["--force", "-f", "delete"]);

export function verifyIsolationPlan(input: IsolationInput): IsolationResult {
  const protectedSet = new Set(input.existingProtectedNames.map((n) => n.trim().toLowerCase()));

  if (protectedSet.has(input.targetRepo.trim().toLowerCase())) {
    return { allowed: false, reason: `Target repo "${input.targetRepo}" matches a protected name.` };
  }
  if (protectedSet.has(input.targetCloudflareProject.trim().toLowerCase())) {
    return {
      allowed: false,
      reason: `Target Cloudflare project "${input.targetCloudflareProject}" matches a protected name.`,
    };
  }

  const badFlag = (input.commandFlags ?? []).find((f) => DESTRUCTIVE_FLAGS.has(f.trim().toLowerCase()));
  if (badFlag) {
    return { allowed: false, reason: `Destructive flag "${badFlag}" is not allowed.` };
  }

  return { allowed: true, reason: "Target names and flags are isolated and safe." };
}
