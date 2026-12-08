import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline/promises";
import { ApiClient, unwrapData } from "../src/api-core.ts";
import { localDate } from "../src/domain.ts";
import type { Session } from "../src/models.ts";

type CheckStatus = "pass" | "blocked" | "fail";
type Check = { name: string; status: CheckStatus; note?: string };
const origin = process.env.EXPO_PUBLIC_API_ORIGIN ?? "https://ombor.me";
const checks: Check[] = [];
const artifacts = new URL("../../artifacts/", import.meta.url);

function record(name: string, status: CheckStatus, note?: string) {
  checks.push({ name, status, ...(note ? { note } : {}) });
}

async function save() {
  const status: CheckStatus = checks.some((check) => check.status === "fail")
    ? "fail"
    : checks.some((check) => check.status === "blocked")
      ? "blocked"
      : "pass";
  await mkdir(artifacts, { recursive: true });
  await writeFile(
    new URL("live-api-result.json", artifacts),
    JSON.stringify(
      {
        date: localDate(),
        origin,
        status,
        passed: status === "pass",
        checks,
      },
      null,
      2,
    ),
  );
}

try {
  const health = await fetch(`${origin}/api/health`, {
    headers: { Accept: "application/json" },
  });
  assert.equal(health.status, 200);
  record("health", "pass");

  if (process.env.OMBOR_QA_LIVE !== "1") {
    record(
      "production mutation guard",
      "blocked",
      "Set OMBOR_QA_LIVE=1 only with disposable account inputs.",
    );
    await save();
    console.log("PASS health; live mutation guard refused credentialed checks.");
    process.exit(0);
  }

  const email = process.env.OMBOR_QA_EMAIL;
  const phoneNumber = process.env.OMBOR_QA_PHONE;
  const password = process.env.OMBOR_QA_PASSWORD;
  if (!email || !phoneNumber || !password)
    throw new Error(
      "OMBOR_QA_EMAIL, OMBOR_QA_PHONE, and OMBOR_QA_PASSWORD are required disposable inputs.",
    );

  let cookie: string | null = null;
  const client = new ApiClient(
    origin,
    fetch,
    {
      get: async () => cookie,
      set: async (value) => {
        cookie = value;
      },
    },
    () => undefined,
  );

  const started = unwrapData(
    await client.request<
      | { challengeId: string; expiresAt: string }
      | { success: true; data: { challengeId: string; expiresAt: string } }
    >("/api/auth/signup/start", "POST", {
      fname: "Mobile",
      lname: "QA",
      email,
      phoneNumber,
      password,
      passwordConfirmation: password,
    }),
  );
  record("verified signup start", "pass");

  let code = process.env.OMBOR_QA_OTP?.trim();
  if (!code) {
    if (!process.stdin.isTTY || !process.stdout.isTTY) {
      record(
        "OTP handoff",
        "blocked",
        "Run this command in an interactive terminal and enter the newly received code without restarting the harness.",
      );
      await save();
      console.log("BLOCKED signup start; interactive OTP entry is required to continue.");
      process.exit(0);
    }
    const prompt = createInterface({ input: process.stdin, output: process.stdout });
    try {
      code = (await prompt.question("Enter the newly received six-digit OTP: ")).trim();
    } finally {
      prompt.close();
    }
  }
  if (!/^\d{6}$/.test(code)) throw new Error("OMBOR_QA_OTP must be six digits.");

  const session = unwrapData(
    await client.request<Session | { success: true; data: Session }>(
      "/api/auth/signup/verify",
      "POST",
      { challengeId: started.challengeId, code },
    ),
  );
  assert.ok(cookie);
  assert.equal(session.user.emailVerifiedAt !== null, true);
  record("OTP verification and session cookie", "pass");

  const restored = unwrapData(
    await client.request<Session | { success: true; data: Session }>(
      "/api/auth/me",
    ),
  );
  assert.equal(restored.user.id, session.user.id);
  record("session restore", "pass");

  await client.request("/api/auth/signout", "POST");
  assert.equal(cookie, null);
  record("signout", "pass");

  const loggedIn = unwrapData(
    await client.request<Session | { success: true; data: Session }>(
      "/api/auth/login",
      "POST",
      { phoneNumber, password },
    ),
  );
  assert.ok(loggedIn.user.id);
  record("login", "pass");

  const manualChecks = [
    "store creation",
    "entry-code join request",
    "invitation acceptance",
    "owner manager seller hierarchy",
    "seller landing-cost isolation",
    "seller mutation isolation",
    "token-order inventory search",
    "sizes 33 through 44",
    "pair stock addition",
    "box stock addition",
    "open-box transfer",
    "retained-image edit",
    "pair sale",
    "box-opening sale confirmation",
    "sold-products date filter",
    "seller own-sales scope",
    "owner manager all-sales scope",
    "sale cancellation",
    "session restart restoration",
    "signout-all revocation",
  ];
  const manualNote =
    process.env.OMBOR_QA_ALLOW_STOCK === "1"
      ? "Run and record this check with the manual isolated-store checklist; automatic destructive cleanup is intentionally disabled."
      : "Set OMBOR_QA_ALLOW_STOCK=1 only for an isolated disposable store, then run the manual checklist.";
  for (const name of manualChecks) record(name, "blocked", manualNote);
  await client.request("/api/auth/signout", "POST");
  await save();
  console.log("BLOCKED credentialed authentication passed; isolated-store checks remain manual.");
} catch (error) {
  record(
    "harness",
    "fail",
    error instanceof Error ? error.message.replace(/[\w.+-]+@[\w.-]+/g, "[redacted]") : "unknown error",
  );
  await save();
  throw error;
}
