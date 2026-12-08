import test from "node:test";
import assert from "node:assert/strict";
import {
  authFlowReducer,
  initialAuthFlowState,
} from "../src/auth-flow-core.ts";

test("verified signup completion clears transient challenge state", () => {
  const started = authFlowReducer(initialAuthFlowState, {
    type: "signupStarted",
    challengeId: "signup-challenge",
    expiresAt: "2026-11-13T12:10:00.000Z",
    sentAt: 1_000,
  });
  assert.equal(started.signup?.challengeId, "signup-challenge");
  assert.deepEqual(
    authFlowReducer(started, { type: "signupCompleted" }),
    initialAuthFlowState,
  );
});

test("password reset completion clears challenge and reset token", () => {
  const started = authFlowReducer(initialAuthFlowState, {
    type: "resetStarted",
    challengeId: "reset-challenge",
    expiresAt: "2026-11-13T12:10:00.000Z",
    sentAt: 2_000,
  });
  const verified = authFlowReducer(started, {
    type: "resetVerified",
    resetToken: "one-use-token",
  });
  assert.equal(verified.resetToken, "one-use-token");
  assert.deepEqual(
    authFlowReducer(verified, { type: "resetCompleted" }),
    initialAuthFlowState,
  );
});
